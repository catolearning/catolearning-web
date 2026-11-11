# nginx on the VPS

These files are the live configs; edit them here, then copy them to the server and reload:

```bash
scp deploy/nginx/catolearning.com.conf catolearning:/etc/nginx/sites-available/catolearning.com
scp deploy/nginx/catolearning-limits.conf catolearning:/etc/nginx/conf.d/catolearning-limits.conf
ssh catolearning 'nginx -t && systemctl reload nginx'
```

Check the reload really happened (`ps -o lstart -C nginx` shows new workers). A `limit_req_zone` can't change its key on a reload: nginx keeps the old config and only logs an `[emerg]` in `/var/log/nginx/error.log`. Give a zone a new name instead.

`/etc/nginx/nginx.conf` is the stock Ubuntu file with two changes for exam rushes: `worker_rlimit_nofile 8192;` at the top level, and `worker_connections 4096;` in `events`. Each student uses two connections (browser to nginx, nginx to the app), so the stock 768 capped the site at about 380 students at once.

nginx sends `/_next/static/`, `/assets/` and `/og-image.png` itself, straight from `/opt/app/current` (the running release), so the app's CPU only goes to pages and the API. Those locations repeat the app's security headers that matter for files, because nginx's own responses don't pass through Next.

The app runs as one Node process. Don't switch pm2 to cluster mode for more cores: with SQLite's single writer, a 2-process load test started exams 2x slower. A faster CPU helps; a second core mainly gives nginx (TLS) its own.
