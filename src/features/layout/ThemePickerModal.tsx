import React from 'react';
import { X, Palette, Check } from 'lucide-react';

export type AppThemeId =
  | 'ocean'
  | 'royal'
  | 'emerald'
  | 'indigo'
  | 'cream'
  | 'dark';

export type ButtonShape = 'modern' | 'pill' | 'sharp';

interface ThemeOption {
  id: AppThemeId;
  name: string;
  desc: string;
  gradient: string;
  surface: string;
}

export const APP_THEMES: ThemeOption[] = [
  {
    id: 'royal',
    name: 'Tím Hoàng Gia',
    desc: 'Hiện đại, sang trọng (phong cách S.Tex)',
    gradient: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
    surface: '#f8f7ff',
  },
  {
    id: 'ocean',
    name: 'Xanh Đại Dương',
    desc: 'Thanh lịch, chuẩn giáo dục',
    gradient: 'linear-gradient(135deg, #0284c7, #2563eb)',
    surface: '#f5f8fc',
  },
  {
    id: 'emerald',
    name: 'Ngọc Lục Bảo',
    desc: 'Tươi mát, giảm mỏi mắt',
    gradient: 'linear-gradient(135deg, #059669, #0d9488)',
    surface: '#f4fbf8',
  },
  {
    id: 'indigo',
    name: 'Chàm Học Thuật',
    desc: 'Chuyên sâu, tập trung cao',
    gradient: 'linear-gradient(135deg, #1e3a8a, #3730a3)',
    surface: '#f6f7fb',
  },
  {
    id: 'cream',
    name: 'Giấy Kem Dịu Mắt',
    desc: 'Tông giấy ấm khi đọc đề lâu',
    gradient: 'linear-gradient(135deg, #b45309, #d97706)',
    surface: '#fdf8f0',
  },
  {
    id: 'dark',
    name: 'Tối Dịu Mắt',
    desc: 'Chế độ ban đêm chống chói',
    gradient: 'linear-gradient(135deg, #1e293b, #0f172a)',
    surface: '#0f172a',
  },
];

interface ThemePickerModalProps {
  theme: AppThemeId;
  btnShape: ButtonShape;
  onChangeTheme: (t: AppThemeId) => void;
  onChangeBtnShape: (s: ButtonShape) => void;
  onClose: () => void;
}

export const ThemePickerModal: React.FC<ThemePickerModalProps> = ({
  theme,
  btnShape,
  onChangeTheme,
  onChangeBtnShape,
  onClose,
}) => {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 640, width: '94%' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <Palette size={18} style={{ verticalAlign: -3, marginRight: 6 }} />
            Giao diện &amp; Bảng màu Phòng Thi Số
          </h3>
          <button className="icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <div>
            <strong style={{ display: 'block', marginBottom: '0.5rem' }}>
              Chọn bảng màu (6 chủ đề)
            </strong>
            <div className="theme-grid">
              {APP_THEMES.map((t) => {
                const active = theme === t.id;
                return (
                  <button
                    key={t.id}
                    className={`theme-card ${active ? 'active' : ''}`}
                    onClick={() => onChangeTheme(t.id)}
                  >
                    <div className="theme-swatch" style={{ background: t.gradient }}>
                      {active && <Check size={16} color="#fff" />}
                    </div>
                    <div className="theme-meta">
                      <strong>{t.name}</strong>
                      <span>{t.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <strong style={{ display: 'block', marginBottom: '0.5rem' }}>
              Kiểu dáng nút bấm
            </strong>
            <div className="filter-pills">
              {(
                [
                  ['modern', 'Hiện đại (bo vừa)'],
                  ['pill', 'Mềm mại (bo tròn)'],
                  ['sharp', 'Sắc nét (tối giản)'],
                ] as [ButtonShape, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  className={`q-pill ${btnShape === id ? 'active' : ''}`}
                  onClick={() => onChangeBtnShape(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
