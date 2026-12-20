# Syntaxae — Aprende francés desde cero con lógica, calma y pasos pequeños

**Syntaxae** (*Syntaxe*) es una aplicación web y móvil instalable (**PWA**) diseñada para aprender francés desde cero a tu ritmo: pasos cortos de 3 minutos, vocabulario organizado por temas cotidianos que tú eliges, repetición espaciada científica (**FSRS-4.5**), fidelización diaria positiva y **28 pequeños logros**, sin temporizadores ni vidas punitivas.

---

## Cómo funciona la aplicación

1. **Elige qué te motiva hoy (5 temas cotidianos, 50 tarjetas base):**
   - **En casa** (`casa`): objetos y rutinas del día a día.
   - **Salir con amigos** (`amigos`): quedar, charlar y hacer planes.
   - **Visitando Francia** (`francia`): transporte, direcciones, hoteles y cortesía.
   - **Comida y café** (`comida`): cafés, panaderías y restaurantes.
   - **Tiempo libre** (`tiempo_libre`): aficiones, paseos y descanso.
2. **Micro-sesiones de repetición de 5 pasos (~2–3 min):**
   - Una sola cosa en pantalla en cada paso: escucha y elige significado (`francés → español`), repetición activa inversa (`español → francés`) y construcción de una frase corta con bloques táctiles.
   - Cada respuesta actualiza automáticamente tu calendario de memoria **FSRS-4.5** (`Repasar`).
3. **Sistema de fidelización diaria y 28 Pequeños Logros:**
   - **+1 punto** automático al entrar cada día (calendario semanal `L M X J V S D`), **+2 puntos** por micro-sesión completada, **+3** por módulo y **+1** por cada logro nuevo.
   - Nunca pierdes puntos acumulados si un día descansas.
4. **Herramientas de apoyo (discretas en «Más herramientas»):**
   - **Guías paso a paso (`M0–M6`)**: fonética, artículos y elisión (`l'`), `être`/`avoir`, negación `ne ... pas`, preguntas `Est-ce que`, verbos en `-er`, cortesía y futuro cercano.
   - **Pronunciación**: guía determinista grafema → fonema (IPA), conjugador y artículos.
   - **Lecturas guiadas**: 4 textos breves A0–A1 donde puedes pulsar cualquier palabra para ver cómo suena y guardarla en tu repaso.
   - **Diseño sensorial amigable (*Atelier Crème & Or*)**: controles permanentes de silencio, velocidad de voz francesa (`0.65x`, `0.85x`, `1.0x`), IPA, movimiento reducido y modo oscuro cálido (*Noche de Café*).

---

## Stack tecnológico

| Capa | Tecnología | Motivo |
|---|---|---|
| **Backend** | **Node.js 22 + TypeScript + Express** | Compatible de forma nativa con Hostinger Web Apps y fácil de mantener con tipado estricto. |
| **Base de datos** | **MySQL / MariaDB (`mysql2/promise`)** + respaldo JSON local | Adaptado directamente a la BD MySQL de Hostinger (esquema relacional `utf8mb4` autocreado al iniciar); si no defines `DB_HOST` en local, guarda automáticamente en `data/syntaxe_state.json`. |
| **Frontend** | **React 19 + TypeScript + Vite (PWA)** | Interfaz rápida *mobile-first*, instalable en Android/iOS desde el navegador con Service Worker y Web Speech API en francés. |
| **Algoritmo de memoria** | **FSRS-4.5** (implementación propia en TypeScript) | Calcula Estabilidad, Dificultad y Recuperabilidad para programar repasos justo antes del olvido. |
| **Tests** | **Node.js Test Runner (`node:test`)** | Pruebas unitarias e integración sin dependencias pesadas. |

---

## Estructura del proyecto

```text
Syntaxae/
├── package.json               # Scripts unificados (build backend + frontend, start, test)
├── tsconfig.server.json       # Compilación TypeScript del servidor -> dist/
├── server/src/
│   ├── server.ts              # Entrada Express + conexión MySQL / respaldo local
│   ├── router.ts              # API REST (/api/v1/*) + servidor SPA (dist/public)
│   ├── store.ts               # Persistencia MySQL (8 tablas), fidelización y 28 logros
│   ├── vocab.ts               # 5 temas (50 tarjetas) y generador de sesiones de 5 pasos
│   ├── curriculum.ts          # 7 módulos A0–A1 y 4 lecturas guiadas
│   ├── phonetics.ts           # Motor determinista grafema -> fonema (IPA y liaisons)
│   ├── morphology.ts          # Conjugador (-er + irregulares), elisión y negación
│   ├── syntax.ts              # Corrector sintáctico palabra por palabra
│   ├── fsrs.ts                # Algoritmo FSRS-4.5
│   └── tests/app.test.ts      # Batería de tests automáticos
├── web/                       # Frontend React + TypeScript + Vite PWA
│   ├── public/                # manifest.webmanifest, sw.js, icon.svg
│   └── src/                   # Componentes, estilos (Atelier Crème & Or) y cliente API
├── Dockerfile                 # Imagen multi-stage Node 22 Alpine
├── docker-compose.yml         # Arranque local completo con MySQL 8.4 + volumen persistente
└── .env.example               # Plantilla de variables de entorno
```

---

## Cómo arrancarlo en local

### Requisitos
- **Node.js 22+** y `npm`

### Opción 1: Arranque rápido (sin instalar MySQL)
```bash
npm install
npm run build
npm start
```
Abre `http://localhost:8080`. Al no haber `DB_HOST` configurado, el progreso se guarda automáticamente en `data/syntaxe_state.json`.

### Opción 2: Desarrollo en vivo (hot reload)
Abre dos terminales:
```bash
# Terminal 1: backend Express con recarga automática
npm run dev:server

# Terminal 2: frontend Vite en http://localhost:5173 (proxy automático a :8080)
npm run dev:web
```

### Opción 3: Local con MySQL 8 en Docker Compose
```bash
docker compose up -d --build
```
Esto levanta **MySQL 8.4** con volumen persistente (`mysql_data`) y **Syntaxae** en `http://localhost:8080`.

### Ejecutar tests
```bash
npm test
```

---

## Despliegue en Hostinger (Node.js + MySQL)

El proyecto está preparado para desplegarse directamente como **Hostinger Node.js Web App** (desde GitHub o carpeta local):

- **Versión de Node.js:** `22`
- **Comando de build:** `npm run build` (compila el servidor a `dist/server.js` y la PWA a `dist/public/`)
- **Archivo de entrada:** `dist/server.js`
- **Variables de entorno en hPanel (MySQL de Hostinger):**
  ```env
  DB_HOST=127.0.0.1
  DB_PORT=3306
  DB_USER=<usuario_mysql_hostinger>
  DB_PASSWORD=<password_mysql_hostinger>
  DB_NAME=<nombre_bd_hostinger>
  ```
  *(Nota: el servidor crea automáticamente las 8 tablas en `utf8mb4` la primera vez que arranca.)*

---

## Endpoints principales de la API

- `GET /api/health` — Estado del servidor y motor de base de datos activo.
- `GET /api/v1/bootstrap` — Carga inicial (temas, módulos, lecturas, fidelización, logros y preferencias).
- `POST /api/v1/loyalty/checkin` — Registro diario idempotente (+1 punto/día).
- `GET /api/v1/topics` & `PUT /api/v1/topics/focus` — Temas de vocabulario y selección activa.
- `POST /api/v1/practice/session` & `POST /api/v1/practice/answer` — Micro-sesiones de 5 pasos y evaluación con FSRS.
- `GET /api/v1/fsrs/cards` & `POST /api/v1/fsrs/review` — Repaso espaciado FSRS-4.5.
- `POST /api/v1/phonetics/compile` — Guía fonética determinista (IPA + reglas).
- `GET /api/v1/morphology/conjugate` & `GET /api/v1/morphology/article` — Conjugador y artículos.
- `POST /api/v1/syntax/check` — Corrector palabra por palabra.
- `GET /api/v1/achievements` — Los 28 pequeños logros y su progreso.
