# AI Workflow Hub Wireframes

## 1. Overview

This document describes five main screens for the MVP:

1. Projects List
2. Project Overview
3. Workflow Workspace
4. Outputs
5. Connectors

The goal is not visual styling. The goal is to define structure, information priority, and interaction flow clearly enough for UI design and frontend implementation.

---

## 2. Shared Layout Rules

All main pages share the same app shell:

- Left global navigation
- Top bar for project context or page actions
- Main content area
- Optional bottom panel for logs or task status

### 2.1 Global Navigation

Left sidebar items:

- `Projects`
- `Templates`
- `Runs`
- `Connectors`
- `Settings`

Secondary sidebar behavior:

- On project pages, show current project name and quick links:
  - Overview
  - Assets
  - Workflow
  - Outputs
  - Logs

### 2.2 Top Bar

Top bar should support:

- current page title
- project switcher when inside a project
- search
- `Run Workflow` primary action when relevant
- connection or sync status

---

## 3. Page 1: Projects List

### 3.1 Purpose

Entry page for finding, creating, and managing projects.

### 3.2 Layout

```text
+----------------------------------------------------------------------------------+
| Left Nav      | Top Bar: Projects | Search | Filter | Sort | New Project        |
|---------------+---------------------------------------------------------------  |
| Projects      | [Project Cards / Table View Toggle]                             |
| Templates     |                                                                  |
| Runs          |  +-------------------+  +-------------------+  +---------------+ |
| Connectors    |  | Project A         |  | Project B         |  | New Project   | |
| Settings      |  | Template: Video   |  | Template: Ad      |  | Quick create  | |
|               |  | Last run: 2h ago  |  | Last run: failed  |  |               | |
|               |  | 12 assets         |  | 5 assets          |  |               | |
|               |  | Status: Active    |  | Status: Needs fix |  |               | |
|               |  +-------------------+  +-------------------+  +---------------+ |
|               |                                                                  |
|               | [Recent Runs Summary] [Recent Outputs Summary]                   |
+----------------------------------------------------------------------------------+
```

### 3.3 Main Sections

- Search and filtering bar
- Project collection view
- Quick-create card
- Bottom summary strip for recent runs or unfinished work

### 3.4 Key Components

- Search input
- Filter chips:
  - status
  - template
  - updated time
  - connector used
- View mode switch:
  - card view
  - compact table view
- `New Project` button

### 3.5 Key Interactions

- Click a project card to open `Project Overview`
- Hover actions:
  - rename
  - duplicate
  - archive
- `New Project` opens a lightweight creation modal:
  - project name
  - template
  - optional brief

### 3.6 Information Priority

Users should see at a glance:

- what projects exist
- which one needs attention
- what was last run
- whether any workflow is blocked or failed

### 3.7 Notes for Design

- This page should feel operational, not decorative
- Status color and badges matter more than thumbnails
- The unfinished or failed state should stand out immediately

---

## 4. Page 2: Project Overview

### 4.1 Purpose

Provide a single-page summary of the selected project before the user goes deeper into assets, workflow, or outputs.

### 4.2 Layout

```text
+----------------------------------------------------------------------------------+
| Left Nav      | Top Bar: Project Name / Template / Run Workflow / Edit Brief     |
|---------------+---------------------------------------------------------------  |
| Project Nav   | [Project Header]                                                 |
| Overview      |  Name | Status | Template | Last run | Output count              |
| Assets        |                                                                  |
| Workflow      | +------------------+ +------------------+ +--------------------+ |
| Outputs       | | Brief Summary    | | Reference Files  | | Latest Outputs     | |
| Logs          | | Goal             | | Images/docs/etc  | | image/video/text   | |
|               | | Audience         | | upload/manage    | | preview/download   | |
|               | +------------------+ +------------------+ +--------------------+ |
|               |                                                                  |
|               | +--------------------------------------------------------------+ |
|               | | Workflow Snapshot                                             | |
|               | | Input -> Prompts -> Script -> Review -> Video -> Export      | |
|               | +--------------------------------------------------------------+ |
|               |                                                                  |
|               | +------------------+ +------------------+                        |
|               | | Prompt Versions  | | Recent Activity  |                        |
|               | +------------------+ +------------------+                        |
+----------------------------------------------------------------------------------+
```

### 4.3 Main Sections

- Project header summary
- Brief summary card
- Reference files card
- Latest outputs card
- Workflow snapshot
- Recent activity and prompt version history

### 4.4 Key Components

- Project metadata panel
- `Edit Brief` action
- `Add Asset` action
- `Open Workflow` action
- mini-timeline of latest run
- latest output preview tiles

### 4.5 Key Interactions

- Click asset tile to open `Assets` or preview drawer
- Click workflow snapshot node to jump into `Workflow Workspace`
- Click output tile to open `Outputs`
- Click recent run to open logs

### 4.6 Information Priority

This page should answer:

- what this project is about
- what assets exist
- where the workflow currently stands
- what the latest useful output is

### 4.7 Notes for Design

- Keep this page scannable and summary-oriented
- Do not overload it with detailed node configuration
- This page is for orientation and quick action, not deep editing

---

## 5. Page 3: Workflow Workspace

### 5.1 Purpose

This is the core operating page. Users configure, review, and execute the pipeline here.

### 5.2 Layout

```text
+-------------------------------------------------------------------------------------------+
| Left Nav      | Top Bar: Workflow | Save Template | Run Current | Run All | Pause/Resume |
|---------------+--------------------------------------------------------------------------|
| Project Nav   | Left Panel        | Center Canvas / Pipeline          | Right Inspector  |
| Overview      |-------------------+-----------------------------------+------------------|
| Assets        | Variables         | [Input] -> [Ref Prompt] ->        | Node Settings    |
| Workflow      | Assets            | [Script/Storyboard] ->            | Provider         |
| Outputs       | Prompt Snippets   | [Video Prompt] -> [Approval] ->   | Model            |
| Logs          | Template Blocks   | [Video Generation] -> [Export]    | Input Mapping    |
|               |                   |                                   | Prompt Editor    |
|               |                   | Node states: idle/running/failed  | Retry Policy     |
|               |                   |                                   | Approval Rules   |
|               |                   |-----------------------------------+------------------|
|               | Bottom Console: execution logs | screenshots | task status | downloads     |
+-------------------------------------------------------------------------------------------+
```

### 5.3 Main Sections

- Left panel for project inputs and reusable building blocks
- Center workflow view
- Right inspector for selected node
- Bottom execution console

### 5.4 Main Display Modes

The center area should support two modes:

- `Pipeline mode`
  - linear staged flow for common users
- `Canvas mode`
  - node graph for advanced editing

MVP can ship with pipeline mode first.

### 5.5 Key Components

- Asset picker
- variable editor
- prompt template library
- draggable or selectable workflow nodes
- node state badges
- prompt editor with versioning
- provider selector
- run controls
- execution log console

### 5.6 Node Card Structure

Each node card should show:

- node title
- node type
- provider/model
- latest status
- last output summary
- actions:
  - run node
  - open output
  - retry
  - duplicate

### 5.7 Key Interactions

- Select node to open inspector
- Edit prompt or config in inspector
- Run single node
- Run full workflow from current point
- Pause on approval node
- Approve, reject, or edit intermediate output
- Retry failed node without rerunning upstream nodes

### 5.8 Information Priority

This page should make it obvious:

- where the workflow is
- which node is blocked
- what input each node is using
- what output each node produced
- what to do next

### 5.9 Notes for Design

- This page is the product core and should receive the most layout attention
- Treat the right inspector as stable and powerful, not as a tiny drawer
- The bottom console matters because automation failures must be debuggable

---

## 6. Page 4: Outputs

### 6.1 Purpose

Central place to inspect, compare, and export text, image, and video artifacts produced by workflow runs.

### 6.2 Layout

```text
+----------------------------------------------------------------------------------+
| Left Nav      | Top Bar: Outputs | Filter by Node | Filter by Run | Export       |
|---------------+---------------------------------------------------------------  |
| Project Nav   | Left Rail              | Main Preview Area                       |
| Overview      |------------------------+---------------------------------------|
| Assets        | Output List            | Preview Header                         |
| Workflow      | [Text Prompt v3]       | Title | node | run | created time     |
| Outputs       | [Storyboard v2]        |---------------------------------------|
| Logs          | [Image Output #5]      | Large preview:                         |
|               | [Video Output #2]      | - text viewer                          |
|               | [Video Output #3]      | - image viewer                         |
|               |                        | - video player                         |
|               |                        |---------------------------------------|
|               |                        | Metadata / prompt / model / export     |
+----------------------------------------------------------------------------------+
```

### 6.3 Main Sections

- Output list by run or node
- Main preview area
- Metadata panel

### 6.4 Key Components

- Type filters:
  - text
  - image
  - video
- node filters
- run filters
- compare mode toggle
- export/download button

### 6.5 Key Interactions

- Select one output to preview
- Select two outputs to compare
- Jump back to source node in `Workflow Workspace`
- Download a file
- Copy prompt or metadata
- Mark one output as preferred

### 6.6 Information Priority

Users should quickly understand:

- which output came from which step
- which version is the best one
- which prompt/model generated it

### 6.7 Notes for Design

- Preview should dominate the page
- Text metadata must stay close to the asset, not hidden too deeply
- Comparison mode is more important than a complex file manager

---

## 7. Page 5: Connectors

### 7.1 Purpose

Manage all provider connections, browser sessions, capability status, and test actions.

### 7.2 Layout

```text
+----------------------------------------------------------------------------------+
| Left Nav      | Top Bar: Connectors | Add Connector | Test All                   |
|---------------+---------------------------------------------------------------  |
| Projects      | +-------------------------------------------------------------+ |
| Templates     | | Connector Cards Grid / List                                 | |
| Runs          | |                                                             | |
| Connectors    | | +-----------------+  +-----------------+  +---------------+ | |
| Settings      | | | OpenAI          |  | Gemini          |  | Browser Auto  | | |
|               | | | API key: set    |  | API key: set    |  | session: live | | |
|               | | | Models: ready   |  | Models: ready   |  | last test: ok | | |
|               | | | Test | Edit     |  | Test | Edit     |  | Test | Edit   | | |
|               | | +-----------------+  +-----------------+  +---------------+ | |
|               | |                                                             | |
|               | +-------------------------------------------------------------+ |
|               | [Selected Connector Detail Drawer / Panel]                     |
+----------------------------------------------------------------------------------+
```

### 7.3 Main Sections

- Connector cards overview
- detail panel for selected connector
- health and capability indicators

### 7.4 Key Components

- connector status badge
- credential presence indicator
- model/capability list
- `Test Connection`
- `Edit Config`
- `Enable / Disable`
- browser session actions:
  - attach profile
  - login check
  - test upload
  - test download

### 7.5 Connector Types for MVP

- `OpenAI API`
- `Gemini API`
- `Browser Automation`

Optional later:

- `Volcengine Video API`
- `OpenClaw Agent`

### 7.6 Key Interactions

- Open connector card
- add or update credentials
- run connection test
- inspect capability report
- disable a flaky connector without removing configuration

### 7.7 Information Priority

This page must answer:

- which connectors are available
- which ones are healthy
- what each connector can do
- where a failure is coming from

### 7.8 Notes for Design

- This page should behave like an operations panel
- Reliability and diagnostics are more important than branding
- Keep browser automation warnings very explicit

---

## 8. Cross-Page Navigation Flow

Typical user path:

1. Start in `Projects List`
2. Open `Project Overview`
3. Jump into `Workflow Workspace`
4. Run workflow and inspect node status
5. Open `Outputs` to review artifacts
6. Open `Connectors` only when configuration or debugging is needed

---

## 9. Responsive Behavior

### 9.1 Desktop First

This product should be designed desktop-first because workflow authoring and output inspection need space.

### 9.2 Smaller Window Rules

On smaller laptop widths:

- left nav can collapse to icons
- right inspector becomes resizable or tabbed
- bottom console can collapse
- project summary cards stack vertically

### 9.3 Minimum Viable Responsive Support

- 1280px width: full three-column workflow workspace
- 1024px width: compact sidebars
- below 900px: read-only support or limited editing mode is acceptable for MVP

---

## 10. Design Priorities

If design effort is limited, prioritize these in order:

1. Workflow Workspace
2. Outputs
3. Project Overview
4. Projects List
5. Connectors

The reason is simple: workflow execution and output review carry most of the user value.

---

## 11. Suggested Next UI Deliverables

- Low-fidelity grayscale wireframes
- Clickable prototype for the Workflow Workspace
- Component inventory:
  - node card
  - output tile
  - connector card
  - inspector form
  - log console row
