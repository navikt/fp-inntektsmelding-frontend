FROM europe-north1-docker.pkg.dev/cgr-nav/pull-through/nav.no/node:26-slim

WORKDIR /app

COPY package.json ./
COPY dist/ ./dist/
COPY node_modules/ ./node_modules/
COPY public/ ./public/

EXPOSE 8080
CMD ["dist/index.js"]