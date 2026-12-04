# Этап 6 — Клиенты, поиск и desktop-framework

**Категория**: Категория 5 (Часть 2) + Категория 6.
**Репозитории (5)**: Vencord, Vesktop, Cinny, Meilisearch, Tauri.
**Размеры клонов**: Vencord 6.3M, Vesktop 9.8M, cinny 12M, meilisearch 57M,
tauri 39M.
**Язык/Стек**: TypeScript (Vencord), Electron/TS (Vesktop), React/TS (Cinny),
Rust (Meilisearch, Tauri).
**Формат отчёта**: русский, доставлен via `[MAIL to="decider1"]`.

## Общие данные об этапе

- Перед клонированием `df -h /tmp` — ~20G; `rm -rf /tmp/study/*` cleared
  from Stage 5.
- Клоны: Vencord, Vesktop, cinny, meilisearch, tauri — через
  `git clone --depth 1 --filter=blob:none`, каждый verified `OK-*`.
- Все 5 репозиториев детально изучены на уровне кода.
- Финальный русский отчёт доставлен decider1.
- **Проверки по требованию decider1**: `/tmp/study` полностью удалена (пустая);
  `/home/user/Alligator` в исходном чистом состоянии (git status clean, только
  `README.md` + `.git`).

## 1. Vencord (`Vendicated/Vencord`)

**Что это**: система runtime-патчинга клиентского веб-бандла Discord.

**Структура** (`src/`): `webpack/`, `utils/`, `plugins/`, `api/`, `shared/`,
`main/`, `preload.ts`.

### Механизм инъекции и патчинга (`src/webpack/`)
- **`patchWebpack.ts`** — перехват Webpack: `wreq.m` — Webpack-объект с module
  factories, предварительно заполненный и дополняемый через
  `webpackGlobal.push`. Vencord переопределяет setter `bundlePath`,
  обустраивает `moduleFactoriesHandler` (Proxy) над `originalModules`.
  `SYM_ORIGINAL_MODULE_FACTORIES` — символ для оригинала. Через
  `moduleFactoryHandler.apply` патченные factories взвешиваются.
- **`webpack.ts`** — lazy-поиск модулей: `findModuleId(...code)`,
  `findByProps(...props)`, `findByCode(...code)`, `findStore(name)`,
  `findComponent`/`findExportedComponent`, `proxyLazy(...)`, `waitFor*`.
  `lazyWebpackSearchHistory` — история поиска. `findByProps` — по ключам;
  `findByCode` — по regex/строке в минифицированном коде; `findStore` —
  Flux-store по имени.
- **`common/`** — shared webpack-утилиты; **`types.ts`** — типы
  `AnyModuleFactory`, `PatchedModuleFactory`, `MaybePatchedModuleFactory`.
- **Патчи — regex-замены**: в `Patch` (`src/utils/types.ts`) `find`
  (string → RegExp) и `replacement` (string или функция), с optional `when`
  (пред-проверка), `buildMin/Max` (ограничение build-номера),
  `moduleSource` (RegExp, чтобы патчить только конкретный модуль),
  `multiple` (применять к множеству модулей).

### Плагинная система (`src/utils/types.ts`)
- **`definePlugin(p)`** — фабрика плагина. `PluginDef` содержит: `name`,
  `description`, `authors`, `start/stop()`, `patches: Patch[]`, `commands`,
  `dependencies` (авто-загрузка), `required`, `hidden`, `enabledByDefault`,
  `requiresRestart`, `startAt: StartAt` (Init / DOMContentLoaded /
  WebpackReady), `reporterTestable`.
- Расширения:
  - **`flux`** — `Partial<{ [E in FluxEvents]: (event) => void }>` (подписка на
    Flux-события Discord).
  - **`contextMenus`** — `Record<string, NavContextMenuPatchCallback>`.
  - **`commands`** — slash-команды.
  - **`settings`** / `settingsAboutComponent` — настройки в UI.
  - **`toolboxActions`**, **`managedStyle`**, **`userProfileBadge`**.
  - **`messagePopoverButton`** / **`chatBarButton`**.
  - **`onMessageClick` / `onBeforeMessageSend` / `onBeforeMessageEdit`**.
  - **`renderMessageAccessory` / `renderMessageDecoration` /
    `renderMemberListDecorator`** (messageAccessories, messagePopoverButtons,
    chatBarButtons — через render-хуки).
- `StartAt.WebpackReady` — запуск, когда готовы react/flux.
  `ReporterTestable` (None/Start/Patches/FluxEvents).

### Ключевые плагины в `src/plugins/` (170 плагинов)
- **`fakeNitro`** — подделка Nitro (бесплатные смайлы/нитро-функции).
- **`messageLogger`** — логирование редактированных/удалённых сообщений
  (`HistoryModal.tsx`, CSS для скрытых/удалённых).
- **`shikiCodeblocks.desktop`** — подсветка кодов блоков через Shiki
  (api/, components/, hooks/, settings.ts).
- **`voiceMessages`** — голосовые сообщения (`WebRecorder`/`DesktopRecorder`,
  `webmToOgg.ts` — Chromium MediaRecorder записывает webm, конвертируется в
  OggOpus как требует Discord).
- **`spotifyControls`** — управление Spotify (`SpotifyStore.ts` на
  FluxDispatcher, PlayerComponent, SeekBar).
- **`memberCount`** — счётчик участников (`MemberCount.tsx`,
  OnlineMemberCountStore).
- **`permissionsViewer`** — отображение прав.
- **`relationshipNotifier`** — уведомления о статусах отношений (patches +
  settings).
- **`silentTyping`** — скрытый типинг.
- **`translate`** — перевод (`TranslationAccessory.tsx`, native backend,
  языки).
- **`viewIcons`** — вкладки видимости.
- **`arRPC.web`** — Rich Presence.
- **`betterSettings`, `customCommands`, `imageZoom`, `messageLinkEmbeds`,
  `noReplyMention`, `pinDms`, `showHiddenChannels`, `webScreenShare`** и др.

## 2. Vesktop (`Vencord/Vesktop`)

**Что это**: кастомная Electron-обёртка вокруг **Discord Web + Vencord** —
легче и стабильнее официального Discord-клиента.

**Структура**: `src/main/` (основной процесс), `src/preload/` (preload-скрипты),
`src/renderer/` (рендерер), `src/shared/`.

- **`src/main/mainWindow.ts`** — создание окна:
  `webPreferences: { nodeIntegration: false, sandbox: true,
  contextIsolation: true, preload: preload.js, backgroundThrottling: false }` —
  строгая изоляция рендерера.
- **`src/main/index.ts`, `main.ts`** — запуск/bootstrap.
- **`src/main/preload/`** — `VesktopNative.ts`, `typedIpc.ts` — типизированный
  IPC-API. **`src/renderer/`** — patches, fixes, globalShortcuts, rpc,
  reactiveState.

### Решение проблем на Linux/Wayland/Windows/macOS
- **Захват звука при демонстрации экрана на Linux через PipeWire — venmic**:
  `src/main/venmic.ts` — импортирует нативный аддон **`@vencord/venmic`**
  (`dist/venmic-${arch}.node`), `PatchBay` API. `importVenmic()` проверяет
  `PatchBay.hasPipeWire()`; `obtainVenmic()` создаёт экземпляр.
  `buildLinkData({include, exclude})` — виртуальный микрофон с фильтрацией
  PipeWire-нод: `list(["application.name","node.name"])`, исключает audioPid,
  `data.exclude.push({"node.virtual":"true"})`. IPC: `VIRT_MIC_START`,
  `VIRT_MIC_START_SYSTEM`, `VIRT_MIC_STOP`, `VIRT_MIC_UNMUTE`.
- **Нативный пикер экранов**: `src/main/screenShare.ts` — через
  `desktopCapturer.getSources({types:["window","screen"]})`; на Wayland —
  request full resolution сразу; через XDG Desktop Portal.
- **Глобальные хоткеи и Push-to-Talk на Wayland**: `src/main/keybinds/` —
  `index.ts` (`IS_WAYLAND` → через portal), `portal.ts` (XDG Desktop Portal —
  регистрация всех действий, пользователь назначает triggers),
  `hook.ts`/`hookProcess.ts`/`nativeHook.ts` (системный захват), `actions.ts`.
  `src/renderer/globalShortcuts/` — `keybindHandler.ts` (PTT — key down/up,
  toggles — key up), `recordKeybind.ts`.
- **Discord Rich Presence (arRPC)**: `src/main/rpc/index.ts` — `createRpcServer`
  + `startGameDetection` из `discord-rpc`, нативный
  `dist/game-detection-${arch}.node`, `arrpc-detectable-db.json` — кастомный
  сервер arRPC через WebSocket/IPC, детекция игр без официального закрытого
  модуля Discord.
- **Кастомный трей**: `src/main/tray.ts` — `Tray`, `trayVariant`
  (tray/trayUnread). **Автозапуск**: `src/main/autoStart.ts` —
  `makeAutoStartLinuxDesktop`, `makeAutoStartLinuxPortal`,
  `autoStartWindowsMac`. **Флаги Chromium** — через webPreferences/CLI.

## 3. Cinny (`cinnyapp/cinny`)

**Что это**: современный Discord-подобный UI/UX на **React** (vite).

**Структура** (`src/app/`): `components/`, `features/`, `pages/`, `state/`,
`hooks/`, `styles/`.

### Дизайн-система Fold и 3/4-колоночный лейаут
- **Fold** — концепция «складываемых» секций интерфейса
  (`src/app/components/sidebar/SidebarItem.tsx`,
  `src/app/pages/client/sidebar/SpaceTabs.tsx`).
- Лейаут:
  - **nav** (`src/app/components/nav/` — `NavCategory`, `NavItem`, список
    серверов/Spaces).
  - **room-list** (`src/app/components/sidebar/` — `Sidebar.tsx`,
    `SidebarContent`, `SidebarStack`, дерево категорий и каналов).
  - **центральный room/timeline** (`src/app/features/room/` — `RoomView.tsx`,
    `RoomTimeline.tsx`).
  - **правый drawer** (`src/app/features/room/MembersDrawer.tsx` — участники,
    треды, пины, поиск).
- **Навигация по иерархии Spaces** (аналог папок серверов и подпространств):
  `features/room-nav/` (`RoomNavItem`), `features/create-space`,
  `space-settings`, `SpaceChildRoomsProvider`.

### Виртуализация ленты и рендеринг
- **Виртуализация** — `@tanstack/react-virtual` 3.2.0.
  `src/app/components/virtualizer/` (`VirtualTile.tsx`), используется в
  `RoomTimeline`, `MembersDrawer`, `MessageSearch`, `Lobby` и др.
  `RoomTimeline.tsx` — лента с `PlaceholderList`, подпиской на
  `atBottomObservable` (авто-прокрутка/прочтён), ignore-лист.
- **Форматирование**: `prismjs 1.30.0` — подсветка кодов (`Message.tsx`);
  кастомный редактор на **Slate** (`src/app/components/editor/`:
  `Editor.tsx` — `withInline(withVoid(withReact(withHistory(createEditor()))))`
  на slate 0.123.0, `Toolbar.tsx`, `Elements.tsx`, autocomplete для
  mentions/эмоций). KaTeX не используется.
- **Предпросмотр медиа, переходы, группировка уведомлений**:
  `RoomView.tsx`, `RoomViewHeader`, `jump-to-time`, реакции (`Reactions.tsx`),
  тред-вью (`thread-view`), уведомления (`RoomNotificationSwitcher`).
- `features/message-search/` — поиск сообщений с виртуализацией и фильтрами.

## 4. Meilisearch (`meilisearch/meilisearch`)

**Что это**: высокопроизводительный поисковый движок на Rust.

**Архитектура крейтов** (`crates/`): `meilisearch` (сервер/HTTP),
`index-scheduler` (планировщик индексации), `milli` (ядро поиска),
`meilisearch-types`, `meilisearch-auth` (ключи/тенант-токены),
`http-client`, `routes`, `filter-parser`, `dump`, `file-store`, `meilitool`.

### Ядро Milli (`crates/milli/src/`) поверх LMDB (heed)
- `index.rs` — `pub struct Index` с `env: heed::Env` и `main: Database`.
  Ключи-базы: `WORDS_FST_KEY`, `WORDS_PREFIXES_FST_KEY`,
  `FACET_ID_STRING_FST`, `word_docids`, `exact_word_docids`
  (`CboRoaringBitmapCodec`), `synonyms`, `documents-ids`,
  `filterable-fields`, `sortable-fields`, `searchable-fields`,
  `fields-ids-map`, `geo-rtree`, `primary-key`, `criteria` и др.
- **Inвертированные индексы и Roaring Bitmaps** — `roaring 0.11.5`
  (`RoaringBitmap`), `CboRoaringBitmapCodec`,
  `word_docids: Database<Str, CboRoaringBitmapCodec>` — битовые множества ID
  документов. Пересечение AND/OR фильтров = bitmap-операции за микросекунды.
- **FST и Levenshtein automata** — `fst 0.4.7` (`words-fst`,
  `words-prefixes-fst`, `facet-id-string-fst`, `FstSetCodec`);
  `levenshtein_automata 0.2.1` (`fst_automaton`) — `build_dfa(word, typos,
  is_prefix)` в `search/mod.rs` строит DFA для толерантности к опечаткам и
  префиксного поиска.

### Пайплайн ранжирования (`crates/milli/src/search/new/`)
- **`ranking_rules.rs`** — `RankingRuleId { Words, Typo, Proximity,
  AttributeRank, Exactness, Sort, GeoSort, VectorSort }`.
- **`bucket_sort.rs`** — bucket sort по правилам: каждый ranking-rule
  потребляет universe (RoaringBitmap), выдаёт bucket (candidates + score),
  результаты накапливаются, с проверкой deadline/non-blocking.
- `query_graph.rs`, `resolve_query_graph.rs`,
  `graph_based_ranking_rule.rs`, `matches/`, `query_term/` — граф запроса для
  proximity/graph-based правил. `sort.rs`, `geo_sort.rs`, `vector_sort.rs`,
  `distinct.rs`, `exact_attribute.rs`.
- **Фасетные фильтры** (`search/facet/`) — `facet_distribution.rs`,
  `facet_range_search.rs`, `filter/` — `filterableAttributes` (изящно для
  `from:user`, `in:channel`, `has:image`, `before:date`), фильтрация через
  RoaringBitmap-пересечения.

### Мультитенантные Tenant Tokens (`crates/meilisearch-auth/`)
- `AuthFilter` (`lib.rs`) — `search_rules`, `key_authorized_indexes`,
  `allow_index_creation`. `is_tenant_token()`,
  `tenant_token_is_index_authorized()`,
  `tenant_token_list_index_authorized()`. **Tenant Tokens — JWT/HMAC с зашитыми
  фильтрами прав доступа к каналам** — `search_rules` инъектируются в запрос
  как обязательный фильтр.

### Гибридный векторный поиск (`crates/milli/src/vector/` + `search/hybrid.rs`)
- `vector/` — `db.rs`, `store.rs`, `embedder/`, `embeddings.rs`,
  `settings.rs`, `session.rs`, `runtime.rs`, `extractor.rs`. Deps:
  **`arroy 0.9.0`** (HNSW), `hannoy 0.3.0`.
- `search/hybrid.rs` — `execute_hybrid(semantic_ratio)`: keyword + vector
  results, объединение candidates
  (`vector_results.candidates | keyword_results.candidates`), рангирование с
  `semantic_ratio`, fusion. Векторный поиск через arroy/HNSW.

### index-scheduler (`crates/index-scheduler/src/`)
- `queue/`, `scheduler/`, `processing.rs`, `filter.rs`, `index_mapper/`,
  `lru.rs`, `dynamic_search_rules/` — асинхронный планировщик индексации
  документов через очереди задач.

## 5. Tauri (`tauri-apps/tauri`)

**Что это**: безопасный lightweight desktop-framework: Rust-бэкенд + системный
WebView, связка оконного менеджера **Tao** и WebView **Wry**.

**Архитектура крейтов** (`crates/`): `tauri` (ядро), `tauri-runtime`
(runtime-абстракции), `tauri-runtime-wry` (Wry-binding), `tauri-codegen`
(кодген/asset-embed), `tauri-macros`, `tauri-utils`, `tauri-bundler`,
`tauri-build`, `tauri-cli`, `tauri-plugin`, `tauri-driver`,
`tauri-macos-sign`, `tauri-schema-generator`. JS: `packages/api`
(`@tauri-apps/api`), `packages/cli`.

### Tao + Wry (системные оконный менеджер и WebView)
- **Tao** (`tao 0.38`) — оконный менеджер; **Wry** (`wry 0.58.2`) — WebView.
  Не шипит runtime — использует системные:
  - **WebView2** (Windows — `webview2_com::...::ICoreWebView2Controller/
    ICoreWebView2Environment`),
  - **WebKitGTK** (Linux — `webkit2gtk::WebView`),
  - **WKWebView** (macOS/iOS — `JniHandle`),
  - **Android WebView**.
- `tauri-runtime` — обобщённый runtime (webview, window, monitor, dpi,
  webview_permissions); `tauri-runtime-wry` — конкретная Wry-реализация.
- `tauri-codegen` — embed/hash/compress assets; парсинг `tauri.conf.json` в
  Config; `tauri-build` — build-time; `tauri-macros` — `#[tauri::command]`,
  `generate_handler!`, `manage`, menu/mobile макросы.

### Безопасный IPC (`crates/tauri/src/ipc/`)
- **`mod.rs`** — `InvokeHandler`, `InvokeResponder`, `InvokeBody` (Json/Raw).
  `Origin`, `RuntimeAuthority`, `CommandScope`, `GlobalScope` — scoping по
  origin.
- **`command.rs`** — `#[tauri::command]` (макрос), `CommandItem`, `CommandArg`
  (аргументы: `CommandScope`, `GlobalScope`, raw request, любой Deserialize);
  ACL-проверка через `ResolvedCommand`.
- **`channel.rs`** — **Channel для быстрого стриминга данных из Rust в JS**:
  `ChannelDataIpcQueue`, `Channel<T>` — «a command can only resolve once, so a
  channel is how you push an arbitrary number of messages»;
  `CHANNEL_ID_HEADER_NAME = "Tauri-Channel-Id"`; frontend создаёт Channel,
  передаёт как CommandArg, `onmessage`.
- **Event система** (`src/event/`) — `EventTarget` (Window/Webview/Global),
  `Listeners`, `EmitArgs`, `emit`/`emit_to`/`listen`.
- **Custom URI protocols** (`src/protocol/`): `tauri://` (`tauri.rs`),
  `asset://` (`asset.rs` — scoped fs-access, multi-range загрузки,
  `asset://localhost/{encoded_path}`), `isolation.rs` — изоляция стороннего
  контента.

### Система безопасности ACL / Capabilities (`crates/tauri-utils/src/acl/`)
- `acl/` — `build.rs` (parse permissions: `PermissionFile`), `capability.rs`
  (**Capability** — выбор прав доступа конкретного окна/WebView к Rust-командам),
  `identifier.rs`, `manifest.rs`, `resolved.rs` (`ResolvedCommand`),
  `schema.rs`, `value.rs`.
- `capability.rs` — `PermissionEntry`: `PermissionRef(Identifier)` или
  `ExtendedPermission { identifier, scope }`. Capability описывает, какие
  команды/permission-наборы разрешены конкретному `target` (window/webview).
  Изолирует сторонний контент.
- **Архитектура плагинов** (`crates/tauri/src/plugin.rs`): `trait Plugin<R>` —
  `name`, `initialize`, `initialization_script`, `register_*`, `extension`;
  `PluginHandle`, `PluginApi`. Плагины: `tauri-plugin-tray`,
  `tauri-plugin-global-shortcut`, `tauri-plugin-notification`,
  `tauri-plugin-updater`, `tauri-plugin-audio-capture`/`webrtc`.
- `packages/api/src/` — `core.ts` (invoke), `event.ts`, `webview.ts`,
  `window.ts`, `tray.ts`, `menu.ts`, `path.ts` — JS-обёртки над IPC.

## Итоговые выводы Stage 6 для Discord-analog

1. **Vencord** — эталонная система runtime-патчинга веб-бандла: перехват
   Webpack, lazy-поиск модулей, regex-патчи, плагины с flux/event/UI-расширениями.
   Урок: функциональность клиента можно добавлять без пересборки.
2. **Vesktop** — тонкая Electron-обёртка: strict contextIsolation, venmic
   (PipeWire виртуальный mic), XDG-portal hotkeys/PTT на Wayland, кастомный
   arRPC для Rich Presence. Урок: стабильный клиент на Web + патч-слой +
   системная интеграция через нативные аддоны.
3. **Cinny** — React-UI с Fold-дизайн-системой, 3/4-колоночный лейаут,
   виртуализация через @tanstack/react-virtual, форматирование Prismjs + Slate.
4. **Meilisearch** — высокопроизводительный поиск: LMDB + Roaring Bitmaps +
   FST/Levenshtein + bucket-sort + фасетные фильтры + tenant-токены + arroy/HNSW.
5. **Tauri** — безопасный desktop-framework: Tao + Wry (WebView2/WebKitGTK/
   WKWebView), безопасный IPC (command/Channel/Event), custom-протоколы, ACL/
   Capabilities, система плагинов.
