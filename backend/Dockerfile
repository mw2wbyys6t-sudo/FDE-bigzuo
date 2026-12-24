# Build the Vue frontend from source so a clean checkout is deployable.
FROM node:20-alpine AS frontend-build
WORKDIR /src/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Build the Go API.
FROM golang:1.25-alpine AS backend-build
WORKDIR /src/backend
COPY backend/go.mod ./
COPY backend/*.go ./
RUN CGO_ENABLED=0 GOOS=linux go build -o /out/issuepilot .

# Runtime image.
FROM alpine:3.20
WORKDIR /app
COPY --from=backend-build /out/issuepilot /app/issuepilot
COPY --from=frontend-build /src/frontend/dist /app/frontend/dist
ENV PORT=8000
ENV FRONTEND_DIST=/app/frontend/dist
ENV ISSUEPILOT_MODE=api
EXPOSE 8000
CMD ["/app/issuepilot"]
