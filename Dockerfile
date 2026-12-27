# Local development image. Production hardening is intentionally out of scope for Phase 1.
FROM node:22-bookworm-slim

WORKDIR /app

# Install dependencies from the existing manifest. A committed lockfile will be
# introduced after dependency resolution is validated in the local environment.
COPY package.json ./
RUN npm install

COPY . .

EXPOSE 3000
CMD ["npm", "run", "dev"]
