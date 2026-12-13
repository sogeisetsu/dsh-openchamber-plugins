# Mermaid 渲染自检

在右侧栏打开这个文件，下面的图应该渲染成图表；每张图下方都有「查看源码」。

## 流程图

```mermaid
flowchart LR
  A[提问] --> B{有 mermaid 代码块?}
  B -->|有| C[渲染图表]
  B -->|没有| D[普通 Markdown]
```

## 时序图

```mermaid
sequenceDiagram
  participant U as 用户
  participant C as 对话
  participant P as 预览
  U->>C: 发送消息
  C-->>U: 渲染图表
  U->>P: 打开 Markdown
  P-->>U: 渲染图表
```

## 状态图

```mermaid
stateDiagram-v2
  [*] --> 流式输出
  流式输出 --> 已完成: 消息结束
  已完成 --> [*]
```

## 普通代码块（不应被处理）

```js
const answer = 42;
console.log(answer);
```
