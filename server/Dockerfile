FROM node:22-alpine
WORKDIR /app
COPY LICENSE NOTICE ./
COPY site site
COPY server server
RUN mkdir -p /data /app/packs && chown node /data
ENV DATA=/data
USER node
VOLUME /data
EXPOSE 8742
HEALTHCHECK --interval=30s --timeout=5s CMD ["node","-e","fetch('http://127.0.0.1:'+(process.env.PORT||8742)+'/api/hello').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node","server/server.mjs"]
