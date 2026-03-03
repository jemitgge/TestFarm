FROM ubuntu:24.04

# Avoid interactive prompts during package installation
ENV DEBIAN_FRONTEND=noninteractive
ENV TZ=Asia/Seoul

# Install Node.js 20 LTS
RUN apt-get update && \
    apt-get install -y curl ca-certificates && \
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && \
    apt-get install -y nodejs && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy project files
COPY . .

# Install dependencies and build
ENV VITE_WS_URL=""
RUN npm ci && \
    npm run build:shared && \
    npm run build:client && \
    npm run build:server

EXPOSE 3001

CMD ["node", "server/dist/main"]
