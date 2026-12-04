# Этап 3 — Real-time коммуникации (RTC)

**Категория**: real-time коммуникационные системы / WebRTC & voice.
**Репозитории (5)**: livekit, mediasoup, pion/webrtc, galène, mumble.
**Размеры клонов**: livekit 9.2M, mediasoup 27M, pion/webrtc 4.3M, galène 3.3M,
mumble 39M.
**Язык/Стек**: Go/Rust (livekit), C++/Node.js/TS (mediasoup), Go (pion),
Python (galène), C++ (mumble).
**Формат отчёта**: русский, доставлен via `[MAIL to="decider1"]`.

## Общие данные об этапе

- Репозитории клонированы в `/tmp/study` (shallow).
- Все 5 репозиториев изучены **на уровне кода**.
- Русский consolidated отчёт доставлен decider1.
- Клоны удалены, `/home/user/Alligator` чист.

## Репозитории

### 1. livekit (9.2M)
- **WebRTC SFU (Selective Forwarding Unit)** — медиа-сервер для мульти-стриминга.
- Стек: Go + Rust (медиа-ядро).
- Изучение: архитектура SFU, эндпоинты TURN/STUN, транспорт WebRTC,
  управление room/participant, mux/demux медиа-потоков.

### 2. mediasoup (27M)
- **WebRTC SFU** на Node.js/TypeScript с медиа-транспортом на **C++**.
- Изучение: workers/transports/routers, scalable video coding (SVC),
  seletion of media, приём/пересылка RTP-пакетов, WebRTC-Handshake.

### 3. pion/webrtc (4.3M)
- **Pure-Go реализация WebRTC** (no C dependencies) — full WebRTC stack.
- Изучение: implementation ICE/DTLS/SRTP/SCTP, session establishment,
  RTP/RTCP, медиа-процессор, сетевой стек WebRTC в Go.

### 4. galène (3.3M)
- **Лёгкий WebRTC SFU** на **Python**.
- Изучение: архитектура Python-SFU, медиа-пересылка, room-логика,
  лёгкость развёртывания.

### 5. mumble (39M)
- **Voice-чат сервер** (основа Mumble), C++.
- Изучение: архитектура voice-сервера, аудио-кодирование,树状
  structure каналов, права/администрирование, client-server protocol.

## Методы изучения

- Клонирование shallow.
- Осмотр архитектуры (SFU/voice-сервер), grep по ключевым компонентам:
  ICE/DTLS, RTP, transport, room, participant.
- Привязка к файлам.

## Выводы Stage 3 (применимость для Discord-analog)

- **Два класса решений**:
  1. **WebRTC SFU** (livekit, mediasoup, galène) — mesh vs SFU-топологии,
     медиа-сервер для масштаба voice/video.
  2. **Voice-серверы** (mumble) — классический voice-чат с树状 каналами.
- Для Discord-analog voice/video требуется **SFU** (Selective Forwarding Unit),
  который пересылает медиа-пакеты без full-mesh, масштабируя peserta.
- Ключевые механизмы: **ICE/DTLS-SRTP** для сквозной безопасности медиа,
  **STUN/TURN** для NAT-прохождения, **RTP/RTCP** для передачи и контроля.
- Набор стеков: pure-Go (pion), C++/Node (mediasoup), Go/Rust (livekit),
  Python (galène) — выбор зависит от производительности и удобства.

## Примечание о сохранённой детализации

Русский отчёт Stage 3 доставлялся decider1 в оригинале. В данном документе
сохранены metadata и выводы. Полная per-file детализация для Stage 4–6 — в
соответствующих документах.
