# IG 粉絲看板

適合 iPad mini 2 常駐的 Instagram 追蹤者看板。使用大字體顯示粉絲總數，並標示台北時間的最後成功更新時間。

## 本機預覽

```sh
python3 -m http.server 4178 --bind 127.0.0.1 --directory web
```

開啟 `http://127.0.0.1:4178/?demo=1` 可看示範資料。

## 部署到 GitHub Pages

1. 先確認 Pages 的可見性符合需求。個人 GitHub 儲存庫的 Pages 網站通常公開，即使儲存庫本身為私人；粉絲數和 IG 帳號名稱也會隨網站公開。
2. 在 GitHub 的 Settings → Pages 選 GitHub Actions 作為發布來源。儲存庫不支援所需的 Pages 可見性時，請先選定適合的部署方式。
3. 把 Meta 授權加到 Settings → Secrets and variables → Actions 的 Secrets。選下方其中一種授權方式。
4. 到 Actions 手動執行「更新 iPad 粉絲看板」，保留「只測試 Meta 授權，不發布」的勾選。授權通過且確認要發布時，在 Variables 新增 `ENABLE_BOARD_DEPLOYMENT=true`，再執行一次並取消勾選，確認部署網址和帳號正確。
5. iPad 用 Safari 開啟部署網址，從分享選單選「加入主畫面」。在「設定 → 螢幕顯示與亮度 → 自動鎖定」選「永不」，並保持看板在前景。

## 定時發布

cron-job.org 在台北時間每小時的整點和半點呼叫 GitHub Actions 的 `deploy.yml`。請求使用 `main` 分支，並將 `verify_only` 設為 `false`，讓工作流程抓取粉絲數並發布到 GitHub Pages。外部排程使用限於本儲存庫的 GitHub 金鑰，Meta 授權由 GitHub Actions 讀取。

發布完成時間取決於 GitHub Actions 的排隊和處理速度。網頁每分鐘讀取已發布的數字，總數變動時所有位數會由左至右逐一翻頁並短暫發亮。右上角大頭貼由 Meta 提供，頁尾顯示最後成功更新時間。Meta 更新失敗時，流程會保留已發布的版本。

## 里程碑

目標為下一個千人門檻。和戰情室一樣，分別用前 30 天及前 90 天內最早的有效快照估計日均成長，再用距離目標的人數換算成達標日期。日期依台北時間計算。缺少有效觀測或成長速度小於等於零時，該期間不產生日期。

`FOLLOWER_FORECAST_SEED` 可在 Actions Secrets 提供同帳號過去 90 天的每日粉絲紀錄，JSON 格式為 `{"username":"帳號","days":{"2026-01-01":1234}}`。看板會累積自身每天第一次成功的觀測作為後續資料。種子資料只在計算步驟使用，網站只發布最新粉絲數與里程碑結果。

## Meta 授權

- **Instagram 登入**：到 [Meta App 主控板](https://developers.facebook.com/apps/)，進入 Instagram → API setup with Instagram login，登入要顯示的 Instagram 專業帳號並產生 Token。在 GitHub Secrets 新增 `IG_LOGIN_TOKEN`。看板會向 Meta 查詢這顆 Token 所屬帳號的粉絲總數，省去手動設定帳號 ID。Meta App 主控板產生的 Token 效期為 60 天。
- **Facebook 登入**：新增 `IG_USER_ID` 和 `IG_ACCESS_TOKEN`，使用連結粉專的 Instagram 專業帳號 ID。若也設定了 `IG_LOGIN_TOKEN`，流程會優先使用 Instagram 登入。
