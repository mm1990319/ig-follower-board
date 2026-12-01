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
3. 在 Settings → Secrets and variables → Actions 的 Secrets 加入 `IG_USER_ID`、`IG_ACCESS_TOKEN`。如採 Instagram Login，在 Variables 設定 `IG_GRAPH_HOST=graph.instagram.com`；預設用 Facebook Login。
4. 到 Actions 手動執行「更新 iPad 粉絲看板」，保留「只測試 Meta 授權，不發布」的勾選。授權通過且確認要發布時，在 Variables 新增 `ENABLE_BOARD_DEPLOYMENT=true`，再執行一次並取消勾選，確認部署網址和帳號正確。
5. iPad 用 Safari 開啟部署網址，從分享選單選「加入主畫面」。在「設定 → 螢幕顯示與亮度 → 自動鎖定」選「永不」，並保持看板在前景。

GitHub Actions 每小時第 13 和 43 分排程查一次 Meta。排程可能延後。網頁每分鐘讀取已發布的數字，其中包含上次成功時間。Meta 更新失敗時，流程會保留已發布的版本；超過 45 分鐘後畫面會顯示「等候下一次更新」。
