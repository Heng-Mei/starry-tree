# starry-tree

一张可以走进雪谷的 3D 圣诞贺卡。蓝金笔触从雪地卷起，星光沿着笔锋游走，渐渐画出松绿的枝叶和金色灯带。树顶星亮起时，烟花绽放，光波掠过雪地。山脊、松林、村庄和圣诞树共用一个透视镜头，环绕、平移和缩放都能看到远近视差。

- [原版 · 星夜圣诞](https://heng-mei.github.io/starry-tree/)：蓝金笔触从雪地卷起，汇成圣诞树。
- [A · 星涡雪谷](https://heng-mei.github.io/starry-tree/A/)：金色星点在雪地旋开，镜头从俯瞰转向仰拍，流光穿过松枝。
- [B · 极光冰湖](https://heng-mei.github.io/starry-tree/B/)：星光落入湖面，涟漪映出极光，冰枝从树尖向下展开。
- [C · 金月灯城](https://heng-mei.github.io/starry-tree/C/)：镜头掠过升起的灯笼，窗灯依次亮起，金线沿红缎勾出树形。

[同步对比 A、B、C](https://heng-mei.github.io/starry-tree/studies/) 可以暂停、拖动开场进度，点击画面进入对应的 3D 场景。

## 操作

| 设备 | 旋转、俯仰 | 缩放 | 平移 |
| --- | --- | --- | --- |
| 触屏 | 单指拖动 | 双指捏合 | 双指拖动 |
| 鼠标 | 左键拖动 | 滚轮 | 右键拖动 |
| 键盘（聚焦画面后） | 方向键 | `+` / `-` | `Shift` + 方向键 |

开场时可随时拖动或缩放，圣诞树会在当前视角下继续成形。右上角可重放开场、播放《平安夜》、重置视角（`Home`）和切换全屏。系统设置为「减少动态效果」时直接展示完成的场景，暂停飘雪、流光和闪烁。

## 本地运行

```sh
python3 -m http.server 8123   # http://localhost:8123
npm test                      # 桌面和移动端取景测试
```

使用支持 WebGL2 的浏览器打开 `/`、`/A/`、`/B/`、`/C/` 或 `/studies/`。三个子目录的 `index.html` 都链接到根目录的同一份页面，无需构建。

## 素材

- `assets/nocturne.webp`：程序绘制的星空球面贴图，8192 × 896。`assets/wind.webp` 控制云纹的流动方向。
- `assets/yishuzi-art.png`：「了凡」手书原图。`assets/liaofan.webp` 是保留原笔迹的蓝金配色版。
- Great Vibes 和 Noto Serif SC 字体子集采用 SIL OFL 1.1，许可见 `assets/*.LICENSE`。
- Three.js r187 和 OrbitControls 采用 MIT 许可，见 `vendor/three.LICENSE`。
