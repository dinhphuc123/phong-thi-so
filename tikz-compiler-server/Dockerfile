# Cloud Dockerfile cho Phòng Thi Số — Fast TikZ -> SVG/PNG Compiler
# Hỗ trợ deploy miễn phí 1-click lên HuggingFace Spaces (16GB RAM, Port 7860) hoặc Render.com / Cloud Run
FROM texlive/texlive:latest

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl ca-certificates poppler-utils \
  && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
  && apt-get install -y --no-install-recommends nodejs \
  && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server.mjs ./

# HuggingFace Spaces mặc định dùng cổng 7860; Render/Cloud Run tự truyền biến PORT
ENV PORT=7860
EXPOSE 7860

CMD ["node", "server.mjs"]
