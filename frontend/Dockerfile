FROM node:22-alpine

WORKDIR /app

# Copy dependency files first for layer caching
COPY package.json package-lock.json* ./

RUN npm install --legacy-peer-deps


# Copy source code
COPY . .

EXPOSE 3000

# Dev mode — no production build step needed during development
CMD ["npm", "run", "dev"]
