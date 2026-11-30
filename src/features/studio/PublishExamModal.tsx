import React, { useState } from 'react';
import {
  X,
  Share2,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  MessageCircle,
} from 'lucide-react';
import {
  buildExamShareUrl,
  buildZaloShareMessage,
  getPublicSiteUrl,
  saveExam,
  setPublicSiteUrl,
} from '../../services/firebase/examService';
import { isFirebaseConfigured } from '../../services/firebase/config';
import type { Exam, GradeFolder, Question } from '../../core/types';

interface PublishExamModalProps {
  existingExam?: Exam | null;
  questions: Question[];
  preamble: string;
  teacherId?: string;
  teacherName?: string;
  onClose: () => void;
  onPublished: (exam: Exam) => void;
}

const GRADES: GradeFolder[] = ['Lớp 12', 'Ôn thi THPT', 'Lớp 11', 'Lớp 10'];

export const PublishExamModal: React.FC<PublishExamModalProps> = ({
  existingExam,
  questions,
  preamble,
  teacherId,
  teacherName,
  onClose,
  onPublished,
}) => {
  const [title, setTitle] = useState(
    existingExam?.title || `Đề kiểm tra Toán (${questions.length} câu)`
  );
  const [grade, setGrade] = useState<GradeFolder>(
    existingExam?.grade || 'Lớp 12'
  );
  const [duration, setDuration] = useState(
    existingExam?.settings.durationMinutes || 45
  );
  const [password, setPassword] = useState(
    existingExam?.settings.roomPassword || ''
  );
  const [showSolution, setShowSolution] = useState(
    existingExam?.settings.showSolutionAfterSubmit ?? true
  );
  const [shuffleQ, setShuffleQ] = useState(
    existingExam?.settings.shuffleQuestions ?? true
  );
  const [publishedExam, setPublishedExam] = useState<Exam | null>(
    existingExam ?? null
  );
  const [publicUrl, setPublicUrl] = useState(() => getPublicSiteUrl());
  const [savedMode, setSavedMode] = useState<'firebase' | 'local' | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<'link' | 'zalo' | null>(null);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const id =
      existingExam?.id ||
      `de-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const exam: Exam = {
      id,
      teacherId,
      title: title.trim() || 'Đề kiểm tra Toán',
      grade,
      author: teacherName || 'Giáo viên Toán',
      preamble,
      questions: existingExam ? existingExam.questions : questions,
      settings: {
        durationMinutes: Math.max(5, duration),
        shuffleQuestions: shuffleQ,
        shuffleOptions: shuffleQ,
        requireGoogleAuth: false,
        roomPassword: password.trim() || undefined,
        showSolutionAfterSubmit: showSolution,
        part1Point: 0.25,
        part3Point: 0.5,
      },
      status: existingExam?.status === 'closed' ? 'closed' : 'published',
      createdAt: existingExam?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    const res = await saveExam(exam);
    setSavedMode(res.mode);
    setPublishedExam(exam);
    onPublished(exam);
    setSaving(false);
  };

  const shareUrl = publishedExam
    ? buildExamShareUrl(publishedExam.id, publicUrl)
    : '';
  const zaloMsg = publishedExam
    ? buildZaloShareMessage(publishedExam, shareUrl)
    : '';
  const qrUrl = shareUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
        shareUrl
      )}`
    : '';

  const copyText = async (txt: string, kind: 'link' | 'zalo') => {
    await navigator.clipboard.writeText(txt);
    setCopied(kind);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="modal-bg" onClick={onClose}>
      <div
        className="modal-box"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3>
            <Share2 size={18} />{' '}
            {publishedExam
              ? 'Chia sẻ Link & Mã QR gửi Zalo'
              : 'Xuất bản đề thi & Tạo link gửi Zalo'}
          </h3>
          <button className="icon-btn-dark" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {!publishedExam ? (
          <form className="publish-form" onSubmit={handlePublish}>
            <div className="entry-field">
              <label>Tên đề thi *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Đề kiểm tra Giữa kỳ I - Toán 12"
              />
            </div>

            <div className="publish-row-2">
              <div className="entry-field">
                <label>Khối lớp / Thư mục</label>
                <select
                  className="select-in"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value as GradeFolder)}
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>

              <div className="entry-field">
                <label>Thời gian làm bài (phút)</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={duration}
                  onChange={(e) => setDuration(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="entry-field">
              <label>Mật khẩu phòng thi (để trống nếu mở tự do)</label>
              <input
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="VD: 12A1"
              />
            </div>

            <label className="check-row">
              <input
                type="checkbox"
                checked={showSolution}
                onChange={(e) => setShowSolution(e.target.checked)}
              />
              Cho học sinh xem đáp án & lời giải chi tiết ngay sau khi nộp bài
            </label>

            <label className="check-row">
              <input
                type="checkbox"
                checked={shuffleQ}
                onChange={(e) => setShuffleQ(e.target.checked)}
              />
              Tự động xáo trộn thứ tự câu hỏi & đáp án (Phần I)
            </label>

            <div className="panel-actions" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn secondary" onClick={onClose}>
                Hủy
              </button>
              <button type="submit" className="btn primary" disabled={saving}>
                <Share2 size={15} />{' '}
                {saving ? 'Đang lưu...' : 'Xuất bản & Tạo link ngay'}
              </button>
            </div>
          </form>
        ) : (
          <div className="share-result">
            <div
              className={`status-pill ${
                savedMode === 'firebase' || isFirebaseConfigured ? 'open' : 'closed'
              }`}
              style={{ display: 'inline-block', marginBottom: '0.65rem' }}
            >
              {savedMode === 'firebase' || isFirebaseConfigured
                ? '☁️ Đã lưu lên Firebase Online — Học sinh mở được từ mọi điện thoại'
                : '⚠️ Đang lưu Local (chưa điền .env Firebase) — Cần nối Firebase & deploy Vercel để HS mở qua Zalo'}
            </div>

            <div className="entry-field" style={{ marginBottom: '0.65rem' }}>
              <label>Tên miền web online (Vercel):</label>
              <input
                value={publicUrl}
                onChange={(e) => {
                  setPublicUrl(e.target.value);
                  setPublicSiteUrl(e.target.value);
                }}
                placeholder="VD: https://phong-thi-so.vercel.app"
              />
            </div>

            <div className="share-grid">
              <div className="share-info-col">
                <div className="entry-field">
                  <label>Đường link trực tiếp cho Học sinh:</label>
                  <div className="copy-row">
                    <input readOnly value={shareUrl} />
                    <button
                      className="btn primary"
                      onClick={() => void copyText(shareUrl, 'link')}
                    >
                      {copied === 'link' ? <Check size={15} /> : <Copy size={15} />}
                      {copied === 'link' ? 'Đã copy' : 'Copy'}
                    </button>
                  </div>
                </div>

                <div className="entry-field">
                  <label>Tin nhắn mẫu gửi nhóm Zalo lớp:</label>
                  <textarea
                    readOnly
                    className="tex-input"
                    style={{ minHeight: 110 }}
                    value={zaloMsg}
                  />
                </div>

                <div className="panel-actions">
                  <button
                    className="btn accent"
                    onClick={() => void copyText(zaloMsg, 'zalo')}
                  >
                    <MessageCircle size={15} />{' '}
                    {copied === 'zalo'
                      ? 'Đã copy tin nhắn Zalo!'
                      : 'Copy tin nhắn gửi Zalo'}
                  </button>
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn secondary"
                    style={{ textDecoration: 'none' }}
                  >
                    <ExternalLink size={15} /> Mở thử như HS
                  </a>
                </div>
              </div>

              <div className="qr-col">
                <div className="qr-label">
                  <QrCode size={15} /> Quét mã vào thi
                </div>
                <img src={qrUrl} alt="QR vào thi" className="qr-img" />
                <span className="muted" style={{ fontSize: '0.78rem' }}>
                  Chiếu lên TV cho HS quét
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
