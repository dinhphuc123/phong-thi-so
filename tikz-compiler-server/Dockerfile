# Lightweight Cloud Dockerfile (Chạy mượt trên Render.com Free Tier — Miễn phí 100%, không cần thẻ)
FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    texlive-latex-base \
    texlive-latex-recommended \
    texlive-latex-extra \
    texlive-pictures \
    texlive-science \
    texlive-lang-vietnamese \
    poppler-utils \
  && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server.mjs ./

ENV PORT=10000
EXPOSE 10000

CMD ["node", "server.mjs"]
