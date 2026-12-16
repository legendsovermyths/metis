import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { toast } from "sonner";

// -- AppContext types (mirrors Rust AppContext) --

export type MetisPhase = "Idle" | "Onboarding" | "Advising" | "Teaching" | "Evaluating" | "Exploring";

export type DialogueKind = "Explainer" | "Question";

export type EventType =
  | "UserMessage"
  | "LlmMessage"
  | "FunctionCall"
  | "FunctionResponse"
  | "UserRequest";

export interface ChatEvent {
  name: string;
  event_type: EventType;
  content: string;
  timestamp: string;
}

export interface EventHistory {
  events: ChatEvent[];
}

export type ReferenceKind = "Journey" | "Explanation" | "None";

export type ExplanationSource =
  | { kind: "problem"; problem_resource_id: number; solution_resource_id: number }
  | { kind: "topic"; topic: string }
  | { kind: "document"; resource_id: number };

export type PendingAction =
  | {
      kind: "explanation";
      source: ExplanationSource;
      notes: string;
    }
  | {
      kind: "journey";
      resource_id: number;
      chapter_id: number | null;
      notes: string;
    };

export interface ChatContext {
  phase: MetisPhase;
  notes: string | null;
  is_done: boolean;
  event_history: EventHistory;
  dialogue_id: number | null;
  pending_action: PendingAction | null;
}

export interface TeachingContext {
  artifact_id: number | null;
  artifact_kind: ReferenceKind | null;
}

export interface AppContext {
  chat: ChatContext;
  teaching: TeachingContext;
}

export interface Journey {
  journey_title: string;
  arcs: JourneyArc[];
}

export interface JourneyArtifacts {
  id: number | null;
  chapter_title: string;
  chapter_dir: string;
  journey: Journey;
  advisor_notes: string;
  tutor_notes: string;
  progress: JourneyProgress;
}

export interface JourneyArc {
  arc_title: string;
  topics: ArcTopic[];
}

export interface ArcTopic {
  name: string;
  mode: "reinvent" | "discover" | "derive" | "connect" | "introduce";
}

export interface ElementDescriptor {
  id: string;
  desc: string;
}

export interface Blackboard {
  elements: ElementDescriptor[];
  description: string;
  image_url?: string | null;
}

export type SegmentAction =
  | { type: "reveal"; targets: string[] }
  | { type: "focus"; targets: string[] }
  | { type: "morph"; from: string; to: string; duration_ms: number }
  | { type: "trace"; target: string; along: string; duration_ms: number; from_pct: number; to_pct: number }
  | { type: "pulse"; targets: string[]; duration_ms: number };

export interface Segment {
  text: string;
  actions: SegmentAction[];
  transcript?: string | null;
  audio_path?: string | null;
}

export type DialogueReference =
  | { Journey: { journey_id: number; arc_idx: number; topic_idx: number } }
  | { Explanation: { explanation_id: number; lesson_idx: number; step_idx: number } }
  | "None";

export interface Dialogue {
  id: number | null;
  reference: DialogueReference;
  idx: number;
  content: string;
  blackboard: Blackboard;
  heading: string;
  marked_complete: boolean;
  visible: boolean;
  segments: Segment[];
  is_ready: boolean;
  kind: DialogueKind;
  concluded: boolean;
}

export function journeyRef(
  ref: DialogueReference,
): { journey_id: number; arc_idx: number; topic_idx: number } | null {
  return typeof ref === "object" && "Journey" in ref ? ref.Journey : null;
}

export function explanationRef(
  ref: DialogueReference,
): { explanation_id: number; lesson_idx: number; step_idx: number } | null {
  return typeof ref === "object" && "Explanation" in ref ? ref.Explanation : null;
}

export interface JourneyProgress {
  journey_id: number;
  arc_idx: number;
  topic_idx: number;
  is_journey_complete: boolean;
}

/** Row from `journeys` table (API). */
export interface JourneyRow {
  id: number;
  chapter_title: string;
  chapter_dir: string;
  journey: Journey;
  created_at: number;
  advisor_notes: string;
  tutor_notes: string;
  folder_id: number | null;
  progress: JourneyProgress;
}

// -- Explanations & folders --

export type DiscoveryKind = "rough" | "observation" | "conclusion" | "idea";

export interface DiscoveryNode {
  id: string;
  kind: DiscoveryKind;
  from: string | string[];
  work?: string;
  see?: string;
  why?: string;
  so?: string;
  "we can"?: string;
}

export type ExplanationKind = "problem" | "topic" | "document";

export interface Lesson {
  title: string;
  question: string;
  lands_on: string[];
  nodes: DiscoveryNode[];
  order: string[];
}

export interface Explanation {
  source: ExplanationKind;
  lessons: Lesson[];
}

/** Graph nodes in teaching order; one step per node. */
export function lessonSteps(lesson: Lesson): DiscoveryNode[] {
  const byId = new Map(lesson.nodes.map((n) => [n.id, n]));
  return lesson.order.map((id) => byId.get(id)).filter((n): n is DiscoveryNode => !!n);
}

export function nodeHeadline(n: DiscoveryNode): string {
  switch (n.kind) {
    case "rough":
      return n.why ?? "";
    case "observation":
      return n.see ?? "";
    case "conclusion":
      return n.so ?? "";
    case "idea":
      return n["we can"] ?? "";
  }
}

/** Row from `explanations` table (API). */
export interface ExplanationRow {
  id: number;
  title: string;
  explanation_directory: string;
  explanation: Explanation;
  created_at: number;
  tutor_notes: string;
  folder_id: number | null;
  progress: ExplanationProgress;
}

export function journeyCounts(j: JourneyRow): { completed: number; total: number } {
  const total = j.journey.arcs.reduce((n, arc) => n + arc.topics.length, 0);
  if (j.progress.is_journey_complete) return { completed: total, total };
  let completed = j.progress.topic_idx;
  for (let i = 0; i < j.progress.arc_idx; i++) {
    completed += j.journey.arcs[i]?.topics.length ?? 0;
  }
  return { completed, total };
}

export function explanationCounts(e: ExplanationRow): { completed: number; total: number } {
  const lessons = e.explanation.lessons;
  const total = lessons.reduce((n, l) => n + l.order.length, 0);
  if (e.progress.is_complete) return { completed: total, total };
  const before = lessons.slice(0, e.progress.lesson_idx).reduce((n, l) => n + l.order.length, 0);
  return { completed: before + e.progress.step_idx, total };
}

export type FolderScope = "study" | "note";

export interface Folder {
  id: number;
  name: string;
  parent_id: number | null;
  scope: FolderScope;
  created_at: number;
}

export interface ExplanationProgress {
  explanation_id: number;
  lesson_idx: number;
  step_idx: number;
  is_complete: boolean;
}

export interface ExplanationArtifacts {
  id: number | null;
  title: string;
  explanation_directory: string;
  explanation: Explanation;
  progress: ExplanationProgress;
  tutor_notes: string;
}

/** Artifact-with-progress for the active teaching session (journey or explanation). */
export type TeachingArtifact =
  | { kind: "Journey"; journey: JourneyArtifacts }
  | { kind: "Explanation"; explanation: ExplanationArtifacts };

// -- Background tasks --

export type TaskStatus = "Pending" | "Running" | "Completed" | "Failed";

export type TaskName = "create_journey" | "create_explanation" | "draft_dialogue" | "cleanup";

export interface NodeCounts {
  total: number;
  waiting: number;
  queued: number;
  running: number;
  done: number;
  skipped: number;
  failed: number;
}

/** A task as listed by `ListTasks`: the record without its store, plus node tallies. */
export interface BackgroundTask {
  id: string;
  name: TaskName | string;
  status: TaskStatus;
  params: Record<string, unknown>;
  error: string | null;
  identity: string | null;
  created_at: number;
  updated_at: number;
  nodes: NodeCounts;
  /** Keys of the nodes running right now. */
  running: string[];
}

export type NodeStatus = "Waiting" | "Queued" | "Running" | "Skipped" | "Done" | { Failed: string };

export interface NodeRecord {
  node_id: string;
  status: NodeStatus;
  parents: string[];
  attempts: number;
  started_at: number | null;
  ended_at: number | null;
  last_error: string | null;
}

export interface TaskGraph {
  nodes: Record<string, NodeRecord>;
  failed: boolean;
  active: number;
}

/** A full task record from `GetTask`. */
export interface TaskDetail {
  id: string;
  name: TaskName | string;
  status: TaskStatus;
  params: Record<string, unknown>;
  store: unknown;
  graph: TaskGraph | null;
  error: string | null;
  identity: string | null;
  created_at: number;
  updated_at: number;
}

// -- Global context setter (registered by AppContextProvider) --

type ContextSetter = ((ctx: AppContext) => void) | null;
let _contextSetter: ContextSetter = null;

export function registerContextSetter(setter: ContextSetter) {
  _contextSetter = setter;
}

// -- Service layer --

type ApiType = "Service" | "UserMessage" | "Task";

interface ServiceResponse {
  response: unknown | null;
  status: "Success" | { Error: string };
  context: AppContext | null;
}

type ServiceRequest =
  | { api_type: "Service"; request_type: string; params: Record<string, unknown> | null }
  | { api_type: "Task"; task_type: TaskName; params: Record<string, unknown> | null }
  | { api_type: "UserMessage"; params: Record<string, unknown> | null };

function describeRequest(req: ServiceRequest): string {
  if (req.api_type === "Service") return req.request_type;
  if (req.api_type === "Task") return `task:${req.task_type}`;
  return "UserMessage";
}

async function callBackend(request: ServiceRequest): Promise<unknown> {
  const raw = await invoke<ServiceResponse>("handle_request", { request });

  if (raw.context && _contextSetter) {
    _contextSetter(raw.context);
  }

  if (raw.status !== "Success") {
    const errMsg =
      typeof raw.status === "object" && "Error" in raw.status
        ? raw.status.Error
        : "Unknown error from backend";
    console.error(`[Metis] ${describeRequest(request)}: ${errMsg}`);
    toast.error("Something went wrong", { description: errMsg, duration: 8000 });
    throw new Error(errMsg);
  }

  return raw.response;
}

function callService(requestType: string, params: Record<string, unknown> | null = null) {
  return callBackend({ api_type: "Service", request_type: requestType, params });
}

async function callTask(
  taskType: TaskName,
  params: Record<string, unknown>,
): Promise<string> {
  const data = (await callBackend({
    api_type: "Task",
    task_type: taskType,
    params,
  })) as { task_id: string };
  return data.task_id;
}

// -- Resource types (mirror Rust ResourceType / Resource) --

export interface Chapter {
  title: string;
  topics: { title: string }[];
}

export interface Section {
  title: string;
  sub_sections: { title: string }[];
}

export type DocumentType =
  | "ResearchPaper"
  | "BlogPost"
  | "TechnicalDocument"
  | "Documentation"
  | "Infographic"
  | "Tutorial"
  | "FAQ";

export type ResourceType =
  | { TextBook: { table_of_content: Chapter[] } }
  | { Document: { document_type: DocumentType; table_of_content: Section[] } }
  | "Question"
  | "Solution";

export interface Resource {
  id: number | null;
  title: string;
  path: string;
  description: string;
  agent_notes: string;
  resource_type: ResourceType;
  created_at: number;
}

// -- API: resources --

export async function getAllResources(): Promise<Resource[]> {
  return (await callService("GetAllResources")) as Resource[];
}

// -- API: journeys --

export async function getAllJourneys(): Promise<JourneyRow[]> {
  return (await callService("GetAllJourneys")) as JourneyRow[];
}

export async function getJourney(id: number): Promise<JourneyRow> {
  return (await callService("GetJourney", { id })) as JourneyRow;
}

export interface CreateJourneyParams {
  resource_id: number;
  chapter_id: number | null;
  advisor_notes: string;
}

export async function createJourney(params: CreateJourneyParams): Promise<string> {
  return callTask("create_journey", params as unknown as Record<string, unknown>);
}

export async function deleteJourney(id: number): Promise<void> {
  await callService("DeleteJourney", { id });
}

export async function deleteResource(id: number): Promise<void> {
  await callService("DeleteResource", { id });
}

export async function moveJourney(id: number, folderId: number | null): Promise<void> {
  await callService("MoveJourney", { id, folder_id: folderId });
}

// -- API: explanations & folders --

export async function getArtifact(
  kind: ReferenceKind,
  parentId: number,
): Promise<TeachingArtifact> {
  return (await callService("GetArtifact", { kind, parent_id: parentId })) as TeachingArtifact;
}

export async function getAllExplanations(): Promise<ExplanationRow[]> {
  return (await callService("GetAllExplanations")) as ExplanationRow[];
}

export async function getExplanation(id: number): Promise<ExplanationRow> {
  return (await callService("GetExplanation", { id })) as ExplanationRow;
}

export async function deleteExplanation(id: number): Promise<void> {
  await callService("DeleteExplanation", { id });
}

export async function moveExplanation(id: number, folderId: number | null): Promise<void> {
  await callService("MoveExplanation", { id, folder_id: folderId });
}

/** Build an explanation (a problem, a topic or a document). Returns a task id. */
export async function createExplanation(source: ExplanationSource, notes = ""): Promise<string> {
  return callTask("create_explanation", { source, notes });
}

export async function getExplanationMaterial(id: number): Promise<string> {
  const res = (await callService("GetExplanationMaterial", { id })) as { material: string };
  return res.material;
}

export async function getFolders(scope: FolderScope = "study"): Promise<Folder[]> {
  return (await callService("GetFolders", { scope })) as Folder[];
}

export async function createFolder(
  name: string,
  parentId: number | null,
  scope: FolderScope = "study",
): Promise<number> {
  const data = (await callService("CreateFolder", {
    name,
    parent_id: parentId,
    scope,
  })) as { id: number };
  return data.id;
}

export async function renameFolder(id: number, name: string): Promise<void> {
  await callService("RenameFolder", { id, name });
}

export async function moveFolder(id: number, parentId: number | null): Promise<void> {
  await callService("MoveFolder", { id, parent_id: parentId });
}

export async function deleteFolder(id: number): Promise<void> {
  await callService("DeleteFolder", { id });
}

// -- API: dialogues --

export async function getAllDialogues(
  kind: ReferenceKind,
  parentId: number,
): Promise<Dialogue[]> {
  return (await callService("GetAllDialogues", { kind, parent_id: parentId })) as Dialogue[];
}

export async function getDialogue(dialogueId: number): Promise<Dialogue> {
  return (await callService("GetDialogue", { dialogue_id: dialogueId })) as Dialogue;
}

/** Records the student's committed answer on a question dialogue, returning it with the attempt appended to its content. */
export async function commitAttempt(
  dialogueId: number,
  chosen: string,
  reasoning: string,
): Promise<Dialogue> {
  return (await callService("CommitAttempt", {
    dialogue_id: dialogueId,
    chosen,
    reasoning,
  })) as Dialogue;
}

/** Marks a dialogue fully consumed — set when an explainer's last segment is revealed. */
export async function concludeDialogue(dialogueId: number): Promise<void> {
  await callService("ConcludeDialogue", { dialogue_id: dialogueId });
}

/**
 * Returns the next prefetched dialogue (marking it visible), or null if none are
 * ready yet. When null, the backend has already spawned draft/compose dialogue
 * tasks — callers should listen to task events and retry.
 */
export async function getNextDialogue(
  kind: ReferenceKind,
  parentId: number,
): Promise<Dialogue | null> {
  const data = await callService("GetNextDialogue", { kind, parent_id: parentId });
  return (data ?? null) as Dialogue | null;
}

// -- API: context & state --

export async function getContext(): Promise<AppContext> {
  return (await callService("GetContext")) as AppContext;
}

export async function setChat(chat: ChatContext): Promise<void> {
  await callService("SetChat", chat as unknown as Record<string, unknown>);
}

export async function setTeaching(teaching: TeachingContext): Promise<void> {
  await callService("SetTeaching", teaching as unknown as Record<string, unknown>);
}

export async function teachingInit(
  artifactKind: ReferenceKind,
  artifactId: number,
): Promise<void> {
  await callService("TeachingInit", { artifact_kind: artifactKind, artifact_id: artifactId });
}

export async function setDialogue(dialogueId: number): Promise<void> {
  await callService("SetDialogue", { dialogue_id: dialogueId });
}

export async function getDialogueLocation(
  dialogueId: number,
): Promise<{ artifact_kind: ReferenceKind; artifact_id: number }> {
  return (await callService("GetDialogueLocation", { dialogue_id: dialogueId })) as {
    artifact_kind: ReferenceKind;
    artifact_id: number;
  };
}

// -- Notes --

export type NoteAnchor =
  | { Journey: { journey_id: number } }
  | { Dialogue: { dialogue_id: number; segment_idx: number | null } }
  | { Explanation: { explanation_id: number; lesson_idx: number | null; step_idx: number | null } };

/** Row from `notes` table. `content` is a serialized TipTap document. */
export interface Note {
  id: number | null;
  title: string;
  content: string;
  anchor: NoteAnchor | null;
  folder_id: number | null;
  created_at: number;
  updated_at: number;
}

export async function getAllNotes(): Promise<Note[]> {
  return (await callService("GetAllNotes")) as Note[];
}

export async function createNote(
  title: string,
  content: string,
  anchor: NoteAnchor | null = null,
  folderId: number | null = null,
): Promise<number> {
  const data = (await callService("CreateNote", {
    title,
    content,
    anchor,
    folder_id: folderId,
  })) as { id: number };
  return data.id;
}

export async function updateNote(id: number, title: string, content: string): Promise<void> {
  await callService("UpdateNote", { id, title, content });
}

export async function deleteNote(id: number): Promise<void> {
  await callService("DeleteNote", { id });
}

export async function moveNote(id: number, folderId: number | null): Promise<void> {
  await callService("MoveNote", { id, folder_id: folderId });
}

// -- API: tasks --

export async function listTasks(): Promise<BackgroundTask[]> {
  return (await callService("ListTasks")) as BackgroundTask[];
}

export async function getTask(id: string): Promise<TaskDetail> {
  return (await callService("GetTask", { id })) as TaskDetail;
}

export async function deleteTask(id: string): Promise<void> {
  await callService("DeleteTask", { id });
}

export async function retryTask(id: string): Promise<void> {
  await callService("RetryTask", { id });
}

// -- API: agent message --

export interface AgentResponse {
  content: { message: string };
  message_type: "Chat";
}

export async function sendMessage(message?: string): Promise<AgentResponse> {
  const data = await callBackend({
    api_type: "UserMessage",
    params: { message: message ?? null },
  });
  return data as AgentResponse;
}

// -- API: agent-initiated user input (human-in-the-loop popup) --

/** A request emitted by the backend when a tool needs input from the user. */
export interface AgentInputRequest {
  request_id: string;
  kind: string;
  title?: string;
  prompt?: string;
  /** The agent's own note about this resource — echoed straight back on submit. */
  notes?: string;
}

/**
 * One piece of material, shaped to match the backend `UserInput` enum
 * (externally tagged: the single key names the variant).
 */
export type UserInputItem =
  | { File: string }
  | { Image: { src: string; mime: string } }
  | { Url: string }
  | { Text: string };

/** Deliver the user's gathered material back to the waiting tool. */
export async function submitAgentInput(
  requestId: string,
  inputs: UserInputItem[],
  notes: string,
): Promise<void> {
  await callService("SubmitUserInput", { request_id: requestId, inputs, notes });
}

/** Abandon a pending input request so the waiting tool errors out instead of hanging. */
export async function cancelAgentInput(requestId: string): Promise<void> {
  await callService("CancelUserInput", { request_id: requestId });
}

/**
 * Upload material directly (no agent waiting) — runs the same classify→structure
 * ingestion and returns the new resource's id.
 */
export async function uploadResource(inputs: UserInputItem[], notes = ""): Promise<number> {
  const data = (await callService("SubmitUserInput", { inputs, notes })) as {
    resource_id: number;
  };
  return data.resource_id;
}

/** Listen for `agent:request_input` events (one popup request at a time). */
export async function subscribeAgentInput(
  handler: (req: AgentInputRequest) => void,
): Promise<UnlistenFn> {
  return await listen<AgentInputRequest>("agent:request_input", (e) => handler(e.payload));
}

// -- Task event subscription --

export interface TaskDoneEvent {
  task_id: string;
}

export interface TaskUpdateEvent {
  task_id: string;
}

export interface TaskEventHandlers {
  /** Fires whenever a task's graph, store or status is written. */
  onUpdate?: (event: TaskUpdateEvent) => void;
  onDone?: (event: TaskDoneEvent) => void;
  onError?: (taskId: string) => void;
}

export async function subscribeTaskEvents(handlers: TaskEventHandlers): Promise<UnlistenFn> {
  const unlisteners: UnlistenFn[] = [];
  if (handlers.onUpdate) {
    unlisteners.push(
      await listen<TaskUpdateEvent>("task:update", (e) => handlers.onUpdate!(e.payload)),
    );
  }
  if (handlers.onDone) {
    unlisteners.push(
      await listen<TaskDoneEvent>("task:done", (e) => handlers.onDone!(e.payload)),
    );
  }
  if (handlers.onError) {
    unlisteners.push(
      await listen<string>("task:error", (e) => handlers.onError!(e.payload)),
    );
  }
  return () => unlisteners.forEach((u) => u());
}
