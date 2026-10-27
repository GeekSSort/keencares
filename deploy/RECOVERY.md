# Recovery & uptime — KeenCares

ব্যাকআপ থেকে সাইট ফেরানো, আর সাইট ডাউন হলে টের পাওয়া — দুটোরই হাতেকলমে গাইড।

## 1. Backup (already running)

`deploy/backup.sh` রোজ রাত ৩টায় ডেটাবেস + ছবি ব্যাকআপ করে, শেষ ৭ দিন রাখে:

```
0 3 * * *  bash /opt/keencares/deploy/backup.sh
```

Output: `backups/db-YYYY-MM-DD.sql.gz` আর `backups/uploads-YYYY-MM-DD.tgz`.

> ⚠️ ব্যাকআপ যেন **সার্ভারের বাইরেও** কপি হয় (R2 / অন্য ডিস্ক)। সার্ভার পুরো মরে গেলে তার ভেতরের ব্যাকআপও যায়।

## 2. Restore — `deploy/restore.sh`

সার্ভারে, প্রজেক্ট ফোল্ডার থেকে:

```bash
bash deploy/restore.sh 2026-10-27    # যে তারিখের ব্যাকআপ ফেরাতে চান
```

স্ক্রিপ্ট যা করে: backend থামায় → ডেটাবেস নতুন করে বানায় → dump লোড করে → ছবি ফেরায় → backend চালু করে।
তারিখ ছাড়া চালালে সে available ব্যাকআপের লিস্ট দেখায়। এটা **destructive** — তাই `yes` টাইপ করে কনফার্ম করতে হয়।

### এটা কি সত্যিই কাজ করে? — হ্যাঁ, drill করে দেখা হয়েছে ✅

আলাদা একটা throwaway Postgres 16-এ (prod-এর মতোই):
`৫০০ সারি সিড → pg_dump|gzip → ডেটাবেস ড্রপ (টেবিল সত্যিই গায়েব) → gunzip|psql রিস্টোর → ৫০০/৫০০ সারি ফেরত।`
তাই backup→restore round-trip প্রমাণিত।

### নিজে আবার drill করতে চাইলে
উপরের ধাপগুলোই একটা ephemeral container-এ চালান (prod ডেটায় হাত না দিয়ে)। মূল কথা: **DROP আর CREATE DATABASE আলাদা স্টেটমেন্টে** চালাতে হয় (একসাথে দিলে "cannot run inside a transaction block")।

## 3. পুরো বক্স মরে গেলে (disaster) — runbook

1. নতুন একটা VPS নিন (**ভিন্ন datacenter/host** হলে ভালো)।
2. `bash deploy/setup-vps.sh` → স্ট্যাক দাঁড় করান।
3. অফ-সাইট ব্যাকআপ থেকে latest `db-*.sql.gz` + `uploads-*.tgz` এনে `backups/`-এ রাখুন।
4. `bash deploy/restore.sh <তারিখ>`।
5. DNS নতুন IP-তে ঘোরান (Cloudflare হলে এক মিনিটে)।

প্র্যাকটিস থাকলে পুরোটা ~৩০ মিনিট।

## 4. Uptime alert — `deploy/healthcheck.sh`

সাইট ডাউন হলে কাস্টমারের আগে **মালিক** যেন Telegram-এ খবর পায়।

> ⚠️ এটা চালাতে হবে এমন একটা মেশিনে যেটা **VPS না** (মালিকের PC, Termux-ওয়ালা ফোন, বা ছোট আলাদা বক্স)। VPS-এর ভেতরে চালালে VPS ডাউন হলে সে নিজেই চুপ।

শপের নিজের Telegram বটই ব্যবহার করে। Cron (প্রতি ৫ মিনিট):

```bash
*/5 * * * * TELEGRAM_BOT_TOKEN=xxx TELEGRAM_CHAT_ID=yyy \
  HEALTH_URL=https://keencares.com/health bash /path/to/healthcheck.sh
```

শুধু **অবস্থা বদলালে** মেসেজ যায় (up→down, down→up) — তাই বারবার বিরক্ত করে না।

### আরও সহজ বিকল্প
ঝামেলা না চাইলে **UptimeRobot** (ফ্রি) `/health`-এ পয়েন্ট করে দিন — ৫ মিনিট পরপর চেক করে ইমেইল/Telegram-এ জানাবে, কিছু চালাতে হয় না।
