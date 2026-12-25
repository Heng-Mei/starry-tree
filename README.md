# starry-tree

一张可以走进雪谷的 3D 圣诞贺卡。星空载入时，蓝金笔触环绕着八角星。第一帧画好后，一颗星落在冰面上，漾开三圈光。镜头从冰面升起，青绿和紫色的笔触绕着树梢盘旋而下，逐层画出覆雪的冰枝。八角星亮起，烟花绽放。冰蓝色的光沿枝条滑落，金色流光顺着灯带绕树上行。

[星夜圣诞](https://heng-mei.github.io/starry-tree/)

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

使用支持 WebGL2 的浏览器打开 [本地预览](http://localhost:8123/)，无需构建。

## 素材

- `assets/nocturne.webp`：星空球面贴图，8192 × 896。`assets/wind.webp` 控制云纹的流动方向，`assets/dusk.webp` 是加载画面用的局部缩略图。
- `assets/yishuzi-art.png`：「了凡」手书原图。`assets/liaofan.webp` 是保留原笔迹的蓝金配色版。
- Great Vibes 和 Noto Serif SC 字体子集采用 SIL OFL 1.1，许可见 `assets/*.LICENSE`。
- Three.js r187 和 OrbitControls 采用 MIT 许可，见 `vendor/three.LICENSE`。
