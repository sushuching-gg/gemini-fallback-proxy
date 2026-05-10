FROM node:22-alpine
LABEL "language"="nodejs"
LABEL "framework"="express"

WORKDIR /app

COPY package.json .
RUN npm install

COPY server.js .

EXPOSE 8080
CMD ["node", "server.js"]
