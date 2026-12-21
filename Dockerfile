FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS verify
WORKDIR /app
COPY package.json server.mjs stream-delivery.mjs ./
COPY context ./context
COPY public ./public
COPY tests ./tests
COPY apps/listener/src/trail.mjs ./apps/listener/src/trail.mjs
COPY apps/listener/src/catalog.mjs ./apps/listener/src/catalog.mjs
COPY apps/listener/src/visual/cover-edges.mjs ./apps/listener/src/visual/cover-edges.mjs
COPY scripts ./scripts
RUN npm run check && npm test
FROM node:24-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 DATA_DIR=/data
RUN mkdir /data && chown node:node /data
COPY --from=verify /app/server.mjs /app/stream-delivery.mjs /app/package.json ./
COPY --from=verify /app/context ./context
COPY --from=verify /app/public ./public
COPY LICENSE ./LICENSE
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:8787/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","server.mjs"]
