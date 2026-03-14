# AI Workflow Hub PRD

## 1. Product Summary

- Product name: `AI Workflow Hub` (working title)
- Product type: Cross-platform desktop app with a local-first web UI
- Target systems: macOS and Windows
- Core value: Put multiple AI tools, prompts, reference assets, generation tasks, and automation steps into one unified workspace

This product is designed for creators who currently move between ChatGPT, Gemini, image tools, video tools, browser tabs, and manual copy/paste workflows. The system should reduce context switching, standardize prompt assets, and allow repeatable automation with human review at critical steps.

## 2. Background and Problem

Current workflow pain points:

- Reference files, requirements, prompts, and outputs are scattered across folders and web tools
- Prompt derivation is manual and repetitive
- Different tools use different interaction models: API, web UI, upload forms, asynchronous tasks
- There is no single page to see project status, intermediate results, and final outputs
- Reusing the same workflow on another computer is difficult

The user workflow shown in the source diagram can be abstracted as:

`reference files + requirements -> image prompt / script-storyboard / video prompt -> combine context -> submit to video tool -> output video`

## 3. Product Goals

### 3.1 Primary Goals

- Centralize AI operations into one interface
- Support reusable workflow templates
- Automate prompt generation and task handoff between tools
- Allow both API-based and browser-automation-based integrations
- Package and distribute for both macOS and Windows

### 3.2 Success Criteria

- A new project can be created and fully executed from one workspace
- At least one end-to-end workflow can run with fewer than 3 manual copy/paste steps
- Workflow templates can be exported/imported to another machine
- Users can inspect every intermediate artifact: prompt, script, storyboard text, generated image, generated video

### 3.3 Non-Goals for MVP

- Team collaboration and multi-user permissions
- Cloud-hosted execution as the primary mode
- Full marketplace of community connectors
- Mobile app

## 4. Target Users

### 4.1 Primary User

- Individual creator / operator who uses multiple AI products to create scripts, reference images, prompts, and videos

### 4.2 Secondary User

- Small content studio that wants repeatable local workflows across several machines

## 5. Product Principles

- Local-first: project files and workflow history live on the user's machine by default
- API-first: use official APIs wherever possible
- Automation with escape hatches: any step can fall back to manual review or browser automation
- Transparent execution: every step exposes inputs, outputs, logs, and retry controls
- Portable templates: workflows are saved as JSON/YAML definitions plus asset references

## 6. Core Use Cases

1. User uploads a reference file and writes a brief requirement.
2. System generates:
   - reference-image prompt
   - script / storyboard description
   - video-generation prompt
3. User reviews and edits intermediate text.
4. System sends the selected outputs into a target image/video model.
5. System polls task status and downloads the final asset.
6. User reruns only failed or low-quality nodes without repeating the full workflow.
7. User saves the workflow as a template and reuses it on another project or another machine.

## 7. Scope

## 7.1 MVP Scope

- Single-user desktop app
- Project workspace with asset upload and prompt editing
- Workflow canvas or staged pipeline view
- Connectors:
  - OpenAI API
  - Gemini API
  - Generic browser automation connector via Playwright
- Human approval nodes
- Output management: versions, downloads, rerun, logs
- Import/export workflow templates

## 7.2 Phase 2 Scope

- Volcengine connector for officially supported video APIs
- OpenClaw connector as optional local execution agent
- Batch runs across multiple briefs
- Preset prompt libraries and prompt variables

## 7.3 Phase 3 Scope

- Cloud sync and team project space
- Shared connector marketplace
- Usage analytics and cost dashboard
- Remote workers / render agents

## 8. Functional Requirements

## 8.1 Project Management

- Create, rename, duplicate, archive projects
- Attach files: docs, images, video, audio, zipped reference packs
- Store metadata: client, style, channel, language, deadline

## 8.2 Workflow Builder

- Create a workflow from template or blank
- Add nodes and connect them
- Define node inputs from:
  - uploaded files
  - text fields
  - outputs of previous nodes
  - global project variables
- Support manual nodes, LLM nodes, media-generation nodes, automation nodes

## 8.3 Node Types

- `Input Node`: requirement, reference file, style pack
- `Prompt Node`: generate image prompt / video prompt / scene prompt
- `Script Node`: generate script, storyboard, shot list
- `Transform Node`: merge, summarize, translate, convert format
- `Approval Node`: human review and edit before continuing
- `Generation Node`: image/video generation through API or browser automation
- `Export Node`: save output, package assets, render report

## 8.4 Connector Layer

- Connector config UI for API keys, browser session, endpoints, model selection
- Connector capability schema:
  - input modes
  - output modes
  - sync vs async
  - file upload support
  - polling support
- Browser connector must support:
  - logged-in browser profile
  - upload files
  - click scripted actions
  - wait for output download
  - screenshot/log capture on failure

## 8.5 Prompt and Asset Management

- Version each prompt and response
- Pin a prompt version as workflow default
- Compare prompt revisions
- Associate output files with the exact prompt/model/run that created them

## 8.6 Execution and Automation

- Run one node or full workflow
- Retry from failed node
- Pause on approval node
- Queue long-running tasks and poll status
- Display execution logs and timing

## 8.7 Cross-Platform Distribution

- Build installers for macOS and Windows
- Support local app updates
- Keep workflows and templates portable across machines

## 9. Non-Functional Requirements

- UI should remain usable during long-running tasks
- Sensitive keys stored in OS keychain/credential vault
- Execution history recoverable after app restart
- Browser automation failures must expose clear diagnostics
- Core offline capability for local project viewing and editing

## 10. Recommended Product Architecture

## 10.1 Product Form

- Desktop shell: Tauri 2
- Frontend: React + TypeScript + Vite
- Local backend: Node.js service
- Database: SQLite
- Browser automation: Playwright
- Queue: local persistent job queue backed by SQLite

## 10.2 Why This Shape

- One codebase serves macOS and Windows
- Tauri gives smaller installers than Electron and is sufficient for a tool centered on local files and web UI
- Node is the most practical place to run connectors, automation scripts, and vendor SDKs
- SQLite is enough for single-user local-first state

## 10.3 Execution Modes

- `API mode`: official provider APIs
- `Browser mode`: scripted interaction with web tools lacking stable APIs
- `Hybrid mode`: API for prompt steps, browser for final render step

## 11. Information Architecture

### 11.1 Main Navigation

- Projects
- Templates
- Runs
- Connectors
- Settings

### 11.2 Project Workspace Subsections

- Overview
- Assets
- Workflow
- Outputs
- Logs

## 12. Key Screens

### 12.1 Projects List

Purpose:
Create or open a project.

Main elements:

- Search and filters
- Project cards or table
- Quick stats: last run, latest output, template used
- New project button

### 12.2 Project Overview

Purpose:
Summarize the project brief, attached assets, current workflow, and latest outputs.

Main elements:

- Brief summary
- Reference files panel
- Current workflow status
- Latest prompt versions
- Latest rendered outputs

### 12.3 Workflow Workspace

Purpose:
Primary operating page for building and running the pipeline.

Main layout:

- Left sidebar: project variables, assets, template snippets
- Center canvas or staged pipeline
- Right inspector: node config, prompt editor, model selector
- Bottom console: logs, status, retries, screenshots

### 12.4 Outputs Page

Purpose:
Inspect and compare intermediate and final outputs.

Main elements:

- Filter by node or run
- Version history
- Preview panel for text/image/video
- Export and download actions

### 12.5 Connectors Page

Purpose:
Manage provider connections.

Main elements:

- Provider cards
- API key status
- Browser session status
- Test connection
- Capability list

### 12.6 Templates Page

Purpose:
Store reusable workflows.

Main elements:

- Template list
- Template preview
- Import/export
- Clone from project

## 13. Page Structure Diagram

```mermaid
flowchart TD
    A["Projects"] --> B["Project Overview"]
    B --> C["Assets"]
    B --> D["Workflow Workspace"]
    B --> E["Outputs"]
    B --> F["Logs"]
    A --> G["Templates"]
    A --> H["Runs"]
    A --> I["Connectors"]
    A --> J["Settings"]

    D --> D1["Input Node: Reference Files + Requirement"]
    D --> D2["Prompt Node: Reference Image Prompt"]
    D --> D3["Script Node: Script / Storyboard / Shot List"]
    D --> D4["Prompt Node: Video Prompt"]
    D --> D5["Approval Node"]
    D --> D6["Generation Node: Video Tool"]
    D --> D7["Export Node"]
```

## 14. Workflow Diagram for Your Current Process

```mermaid
flowchart LR
    A["Reference Files"] --> B["Requirement Input"]
    B --> C["Generate Reference Image Prompt"]
    B --> D["Generate Script / Storyboard"]
    B --> E["Generate Video Prompt"]
    C --> F["Merge Context"]
    D --> F
    E --> F
    F --> G["Human Review / Edit"]
    G --> H["Submit to Video Generator"]
    H --> I["Poll Status / Download Result"]
    I --> J["Output Video + Metadata"]
```

## 15. MVP Workflow Template Definition

Recommended default pipeline:

1. `project_input`
2. `reference_prompt_generation`
3. `script_storyboard_generation`
4. `video_prompt_generation`
5. `review_and_edit`
6. `video_generation`
7. `export_bundle`

Each node should expose:

- node id
- node type
- provider
- model
- input mapping
- output schema
- retry policy
- approval required

## 16. Data Model

### 16.1 Main Entities

- `Project`
- `Asset`
- `WorkflowTemplate`
- `WorkflowNode`
- `Run`
- `RunStep`
- `Connector`
- `PromptVersion`
- `OutputArtifact`

### 16.2 Relationship Summary

- One project has many assets, runs, outputs
- One workflow template has many nodes
- One run has many run steps
- One output artifact maps back to one run step and one prompt version

## 17. Security and Compliance

- API keys stored in macOS Keychain / Windows Credential Manager
- Local encrypted storage for browser session metadata where possible
- Explicit warning that browser automation may break after provider UI updates
- Exportable audit log for each run

## 18. Risks and Mitigations

### 18.1 Third-Party UI Changes

Risk:
Browser-automated tools may break.

Mitigation:

- isolate each browser connector
- add screenshot and selector diagnostics
- design manual recovery steps

### 18.2 Model/API Availability Differences

Risk:
Some tools have no public API or region-limited access.

Mitigation:

- capability-based connector abstraction
- browser/manual fallback path
- keep workflow nodes provider-agnostic where possible

### 18.3 Cross-Platform Differences

Risk:
File paths, browser profiles, and OS credentials behave differently.

Mitigation:

- standardize local path abstraction
- store portable workflow definitions
- keep OS integration in a narrow service layer

## 19. Milestones

### Milestone 1: PRD + UX Prototype

- Finalize information architecture
- Draw high-fidelity screens
- Define node schema and connector interface

### Milestone 2: MVP Build

- Project workspace
- Workflow runner
- OpenAI and Gemini connectors
- Manual approval and export

### Milestone 3: Browser Automation Layer

- Playwright session management
- Generic browser connector
- Failure diagnostics

### Milestone 4: Packaging and Portability

- macOS installer
- Windows installer
- Template import/export

## 20. Suggested Next Deliverables

Choose one next step:

- UX wireframes for the five main screens
- Technical architecture spec with module boundaries and APIs
- Initial code scaffold for Tauri + React + local workflow engine
