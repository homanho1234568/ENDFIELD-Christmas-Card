# ENDFIELD-Christmas-Card

領取你的聖誕卡 // ENDFIELD · 2026（優化版）

## 部署

把以下四個檔案放在網站同一個目錄即可：

- `index.html`
- `style.css`
- `script.js`
- `og-image.png`（社交分享預覽圖）

已部署於 https://christmas.homanho.top/（Cloudflare Pages），
`og:image`／`twitter:image` 已使用該網域的完整網址。

## 分享連結

- `?name=Homan`：預填收件人名字，直接進入信封畫面。
- `?name=Homan&card=3`：固定第 3 張卡（1–5）。
- 只給 `?name=` 時，卡款會由名字決定，同一名字永遠是同一張，
  重新整理不會改變。
- 開卡後的「分享」按鈕會自動產生包含名字和卡款的連結；
  支援 Web Share 的裝置會開系統分享選單，否則複製到剪貼簿。

## 圖片管理（除錯模式）

一般訪客看不到圖片管理功能。需要時在網址加上 `?debug=1`，
「更多」選單入面就會出現「圖片源」，錯誤畫面亦會顯示圖床細節。

圖片載入策略：

1. 只先載入當前卡，其餘在開卡後於 idle time 逐張預載。
2. 成功載入的圖片 URL 會記在 `localStorage`，下次直接使用，
   不再逐個猜副檔名。
3. 本機匯入的圖片會先縮小至最長邊 1600px 並轉成 WebP，
   才存入 IndexedDB。

日後若把插畫搬到自己 hosting（Vercel / Cloudflare），只需改
`script.js` 入面 `buildCandidates()` 回傳的網址，屆時可完全
移除圖床探測邏輯。
