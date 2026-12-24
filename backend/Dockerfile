# IssuePilot Go backend + Vue frontend
# 构建上下文：仓库根目录
#   docker build -f backend/Dockerfile -t issuepilot .
#   docker run -p 8000:8000 --env-file .env issuepilot
FROM golang:1.25-alpine AS build
WORKDIR /src
COPY backend/go.mod ./
COPY backend/*.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/issuepilot .

FROM alpine:3.20
WORKDIR /app
COPY --from=build /out/issuepilot /app/issuepilot
COPY frontend/dist /app/frontend/dist
ENV PORT=8000
ENV FRONTEND_DIST=/app/frontend/dist
ENV ISSUEPILOT_MODE=mock
EXPOSE 8000
CMD ["/app/issuepilot"]
