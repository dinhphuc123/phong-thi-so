# Cloud Run Dockerfile cho ELN TikZ -> SVG Compiler
# Build: docker build -t eln-tikz-compiler .
# Run:   docker run -p 8080:8080 -e PORT=8080 eln-tikz-compiler
FROM texlive/texlive:latest

RUN apt-get update && apt-get install -y --no-install-recommends curl ca-certificates \
  && curl -fsSL https://deb.nodesource.com/setup_22.x | bash - \
  && apt-get install -y --no-install-recommends nodejs \
  && apt-get clean && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server.mjs ./

ENV PORT=8080
EXPOSE 8080

CMD ["node", "server.mjs"]
