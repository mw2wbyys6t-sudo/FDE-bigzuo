# IssuePilot Go backend + Vue frontend
# 构建上下文：仓库根目录
#   docker build -f backend/Dockerfile -t issuepilot .
#   docker run -p 8000:8000 --env-file .env issuepilot
FROM golang:1.25-alpine AS build
WORKDIR /src
COPY backend/go.mod ./
COPY backend/*.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/issuepilot .

# Build the Vue frontend from source so a clean checkout is deployable.
FROM node:20-alpine AS frontend-build
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM alpine:3.20
WORKDIR /app
COPY --from=build /out/issuepilot /app/issuepilot
COPY --from=frontend-build /src/frontend/dist /app/frontend/dist
ENV PORT=8000
ENV FRONTEND_DIST=/app/frontend/dist
ENV ISSUEPILOT_MODE=api
EXPOSE 8000
CMD ["/app/issuepilot"]
