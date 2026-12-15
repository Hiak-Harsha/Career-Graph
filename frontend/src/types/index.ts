// ─── Core Entity Types ──────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  headline?: string;
  bio?: string;
  location?: string;
  phone?: string;
  github_username?: string;
  career_goal?: string;
  education?: string;
  is_public?: boolean;
  created_at: string;
  updated_at: string;
}


export interface WorkExperience {
  id: string;
  user_id: string;
  company: string;
  role: string;
  location?: string;
  start_date: string;
  end_date: string;
  description?: string;
  bullets?: string[];
  is_current?: boolean;
}

export interface Education {
  id: string;
  user_id: string;
  institution: string;
  degree: string;
  field_of_study?: string;
  start_year?: string;
  end_year?: string;
  grade_or_gpa?: string;
}

export interface Certification {
  id: string;
  user_id: string;
  name: string;
  issuer: string;
  issue_date?: string;
  credential_url?: string;
}

export interface SocialLink {
  id: string;
  user_id: string;
  platform: string;
  url: string;
  label?: string;
}

export interface Skill {
  id: string;
  name: string;
  category?: string; // LANGUAGE | LIBRARY | FRAMEWORK | DATABASE | CONCEPT | TOOL | CLOUD
  description?: string;
}

export interface Domain {
  id: string;
  name: string;
  description?: string;
  parent_domain_id?: string;
  created_by?: string;
}

export interface Evidence {
  id: string;
  type: string; // GITHUB_COMMIT | GITHUB_PR | GITHUB_RELEASE | README | DOCUMENT | SOURCE_FILE
  source: string;
  source_url?: string;
  source_identifier?: string;
  content?: string;
  captured_at: string;
  confidence: number;
}

export interface Claim {
  id: string;
  claim: string;
  claim_type?: string; // TECHNICAL_ACHIEVEMENT | DOMAIN_EXPERTISE | ARCHITECTURE | OPTIMIZATION
  confidence: number;
  origin?: string; // DETERMINISTIC | AI_PROPOSED
  status?: string; // ai_suggested | user_confirmed | user_rejected
  project_id?: string;
  evidence: Evidence[];
}

// ─── Project Types ───────────────────────────────────────────────────────────

export type ProjectStatus =
  | "IDEA"
  | "EXPLORING"
  | "PLANNED"
  | "ACTIVE"
  | "COMPLETED"
  | "MAINTAINED"
  | "PAUSED";

export type ProjectType =
  | "PERSONAL"
  | "ACADEMIC"
  | "RESEARCH"
  | "PROFESSIONAL"
  | "HACKATHON";

export interface Project {
  id: string;
  title: string;
  description?: string;
  status: ProjectStatus;
  project_type: ProjectType;
  complexity_score?: number;
  repository_url?: string;
  demo_url?: string;
  started_at?: string;
  completed_at?: string;
  created_at?: string;
  updated_at?: string;
  skills?: Skill[];
  domains?: Domain[];
  claims?: Claim[];
}

// ─── Progress Types ──────────────────────────────────────────────────────────

export type ProgressLevel =
  | "EXPOSURE"
  | "PRACTICING"
  | "DEVELOPING"
  | "PROFICIENT"
  | "STRONG"
  | "ADVANCED";

export type Trajectory = "DECREASING" | "STABLE" | "INCREASING";

export interface DomainProgress {
  id?: string;
  domain: Domain;
  exposure_score: number;
  activity_score: number;
  evidence_score: number;
  depth_score: number;
  recency_score: number;
  current_level: ProgressLevel;
  trajectory: Trajectory;
  first_detected?: string;
  last_active?: string;
}

export interface SkillProgress {
  id?: string;
  skill: Skill;
  evidence_count: number;
  usage_frequency: number;
  depth_score: number;
  recency_score: number;
  confidence: number;
  trajectory: Trajectory;
  current_level: ProgressLevel;
  first_seen?: string;
  last_used?: string;
}

// ─── Idea Types ──────────────────────────────────────────────────────────────

export type IdeaStatus = "EXPLORING" | "PROTOTYPE" | "MATURING" | "ABANDONED" | "MATURED";
export type IdeaMaturity = "EARLY" | "MID" | "MATURE";

export interface Idea {
  id: string;
  title: string;
  description?: string;
  status: IdeaStatus;
  maturity: IdeaMaturity;
  parent_project_id?: string;
  created_at: string;
  updated_at: string;
}

// ─── Problem Solving / Profile Types ────────────────────────────────────────

export interface ProblemSolvingProfile {
  frequently_works_with: string[];
  recurring_patterns_detected: string[];
  primary_archetype?: string;
}

// ─── Timeline Types ──────────────────────────────────────────────────────────

export interface TimelineEntry {
  date: string;
  title: string;
  description?: string;
  skills: string[];
  complexity?: number;
  project_id?: string;
}

// ─── Portfolio Response ──────────────────────────────────────────────────────

export interface PortfolioData {
  profile: UserProfile;
  projects: Project[];
  ideas: Idea[];
  domain_progress: DomainProgress[];
  skills: SkillProgress[];
  problem_solving_profile: ProblemSolvingProfile;
  timeline: TimelineEntry[];
  work_experiences?: WorkExperience[];
  educations?: Education[];
  certifications?: Certification[];
  social_links?: SocialLink[];
  public_resume?: Record<string, unknown> | null;
}

export type VisibilityLevel = "PUBLIC" | "UNLISTED" | "PRIVATE";

export interface ShareLinkEvent {
  id: string;
  event_type: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface ShareLinkItem {
  id: string;
  user_id: string;
  slug: string;
  title: string;
  target_role?: string | null;
  job_description?: string | null;
  resume_id?: string | null;
  recipient_name?: string | null;
  recipient_org?: string | null;
  is_active: boolean;
  expires_at?: string | null;
  view_count: number;
  last_viewed_at?: string | null;
  created_at: string;
  recent_events: ShareLinkEvent[];
}

export interface ShareLinkPublicPayload {
  share_link: ShareLinkItem;
  portfolio: PortfolioData;
  recruiter_match?: RecruiterMatch | null;
}

// ─── Resume Types ────────────────────────────────────────────────────────────

export interface ResumeEvidenceLink {
  label: string;
  url: string;
  type?: string;
}

export interface ResumeProject {
  id: string;
  title: string;
  description?: string;
  skills?: string[];
  technologies?: string[];
  claims?: string[];
  repository_url?: string;
  narrative: string;
  evidence_links: ResumeEvidenceLink[];
  evidence_claims?: EvidenceClaimItem[];
  selected_reasons?: string[];
  included?: boolean;
  custom_bullets?: string[];
}

export interface ResumeData {
  id?: string;
  title?: string;
  target_role: string;
  variant?: "ats" | "visual" | string;
  profile: UserProfile;
  summary?: string;
  projects: ResumeProject[];
  claims: string[];
  skills: string[];
  experience?: Array<{
    id?: string;
    company: string;
    role: string;
    location?: string;
    start_date: string;
    end_date: string;
    description?: string;
    bullets?: string[];
  }>;
  education?: Array<{
    id?: string;
    institution: string;
    degree: string;
    field_of_study?: string;
    start_year?: string;
    end_year?: string;
  }>;
  certifications?: Array<{
    id?: string;
    name: string;
    issuer: string;
    issue_date?: string;
  }>;
  links?: Array<{
    platform: string;
    url: string;
    label?: string;
  }>;
  is_primary?: boolean;
  resume_format?: "ats_clean" | "visual";
  visible_sections?: string[];
  section_order?: string[];
  emerging_domains?: string[];
  evidence_coverage?: number; // 0–1
  claims_verified?: number;
  total_claims?: number;
  created_at?: string;
  updated_at?: string;
}

export interface ResumeSaveRequest {
  id?: string;
  title?: string;
  target_role?: string;
  variant?: string;
  resume_format?: ResumeFormat;
  visible_sections?: string[];
  section_order?: string[];
  summary?: string;
  skills?: string[];
  claims?: string[];
  projects?: ResumeData["projects"];
  experience?: ResumeData["experience"];
  education?: ResumeData["education"];
  certifications?: ResumeData["certifications"];
  links?: ResumeData["links"];
}

// ─── Resume Intelligence Engine Types ────────────────────────────────────────

export type ResumeFormat = "ats_clean" | "visual";

export type ResumePersonality =
  | "editorial"
  | "technical"
  | "modern_professional"
  | "research"
  | "executive"
  | "featured";

export interface AchievementItem {
  icon: string;
  title: string;
  description: string;
  confidence?: number;
  claim_id?: string;
}

export interface AchievementsBlockPayload {
  achievements?: AchievementItem[];
}

export interface DomainSignatureNode {
  id: string;
  name: string;
  category: string;
  level: string;
  evidence_count: number;
}

export interface DomainSignatureEdge {
  source: string;
  target: string;
  relationship: string;
}

export interface RoleFitBreakdown {
  required_capability_coverage: number;
  direct_evidence_coverage: number;
  recent_relevance: number;
  demonstrated_depth: number;
  overall_fit: string;
  fit_score: number;
  is_sufficient_evidence: boolean;
}

export interface ProfessionalIdentity {
  user_id: string;
  candidate_name: string;
  headline: string;
  primary_domains: string[];
  emerging_domains: string[];
  strong_capabilities: string[];
  current_trajectory: string;
  evidence_strength: "High" | "Moderate" | "Developing" | "Insufficient Evidence" | string;
  research_orientation: "Increasing" | "Stable" | "Experimental" | "Unobserved" | string;
  project_style: string;
  signature_nodes: DomainSignatureNode[];
  signature_edges: DomainSignatureEdge[];
  total_verified_claims: number;
  total_repositories: number;
  is_sufficient_evidence?: boolean;
  evidence_coverage?: number;
}

export interface ResumeStrategy {
  target_role: string;
  candidate_positioning: string;
  primary_domains: string[];
  supporting_domains: string[];
  projects_to_highlight: string[];
  skills_to_emphasize: string[];
  evidence_priorities: string[];
  weak_areas: string[];
  unsupported_capabilities?: string[];
  suggested_layout: ResumePersonality;
  role_alignment_score: number;
  role_fit?: RoleFitBreakdown;
  is_sufficient_evidence?: boolean;
}

export interface IdentityBlockPayload {
  name?: string;
  headline?: string;
  email?: string;
  location?: string;
  github?: string;
}

export interface SignatureBlockPayload {
  nodes?: DomainSignatureNode[];
  edges?: DomainSignatureEdge[];
  project_style?: string;
}

export interface PositioningBlockPayload {
  statement?: string;
  evidence_strength?: string;
  summary_bullets?: string[];
}

export interface EvidenceClaimItem {
  id?: string;
  claim: string;
  confidence?: number;
  type?: string;
}

export interface SelectedWorkProject {
  id?: string;
  title: string;
  description: string;
  technologies?: string[];
  repository_url?: string;
  evidence_claims?: EvidenceClaimItem[];
}

export interface SelectedWorkBlockPayload {
  projects?: SelectedWorkProject[];
}

export interface TechnicalDepthCluster {
  domain: string;
  capabilities: string;
  evidence_note?: string;
}

export interface TechnicalDepthBlockPayload {
  clusters?: TechnicalDepthCluster[];
  skills?: string[];
}

export interface TrajectoryBlockPayload {
  trajectory_text?: string;
  next_horizons?: string[];
}

export interface ExperienceBlockPayload {
  experiences?: Array<{
    id?: string;
    company: string;
    role: string;
    location?: string;
    start_date: string;
    end_date: string;
    description?: string;
    bullets?: string[];
  }>;
}

export interface EducationBlockPayload {
  educations?: Array<{
    id?: string;
    institution: string;
    degree: string;
    field_of_study?: string;
    start_year?: string;
    end_year?: string;
  }>;
}

export interface CertificationsBlockPayload {
  certifications?: Array<{
    id?: string;
    name: string;
    issuer: string;
    issue_date?: string;
    credential_url?: string;
  }>;
}

export interface ResumeBlockItem {
  block_type: string;
  title: string;
  subtitle?: string;
  order: number;
  content_payload: Record<string, any>;
}

export interface ResumeBlockRepresentation {
  target_role: string;
  layout_personality: ResumePersonality;
  resume_format?: "ats_clean" | "visual";
  positioning_statement: string;
  blocks: ResumeBlockItem[];
  evidence_coverage_rate: number;
  verification_rate: number;
  generated_at: string;
}

export interface ReadinessDimension {
  dimension: string;
  rating: "Strong" | "Moderate" | "Developing" | string;
  score: number;
  insight: string;
}

export interface ResumeCritique {
  target_role: string;
  readiness_dimensions: ReadinessDimension[];
  overall_readiness: "Strong" | "Moderate" | "Developing" | string;
  recruiter_attention_hierarchy: {
    "0_to_3s": string;
    "3_to_8s": string;
    "8_to_18s": string;
    "18_to_30s": string;
  };
  fails_to_communicate_gaps: string[];
  recommended_improvements: string[];
}

export interface ResumeValidation {
  is_valid: boolean;
  unverified_claims: string[];
  fabricated_metrics_detected: string[];
  sanitized_blocks: ResumeBlockItem[];
  verified_claim_count: number;
  total_claims_checked: number;
}

// ─── Recruiter Types ─────────────────────────────────────────────────────────

export interface CriteriaMatch {
  item_name: string;
  type: string;
  status: "strong" | "moderate" | "weak" | "no_evidence" | "missing" | string;
  details?: string;
  evidence_count?: number;
  freshness?: "ACTIVE" | "HISTORICAL" | "DORMANT" | string;
}

export interface RecruiterData {
  candidate_name?: string;
  role_name: string;
  overall_match: "Strong Match" | "Moderate Match" | "Developing Match" | "Weak Match" | "Insufficient Evidence" | string;
  why_text?: string;
  strengths: string[];
  gaps: string[];
  criteria_matches: CriteriaMatch[];
  evidence_backed_claims: Claim[];
  role_fit?: RoleFitBreakdown;
  proven_capabilities?: string[];
  no_evidence_capabilities?: string[];
  domain_strengths?: Array<{ domain: string; level: string }>;
  demonstrated_skills?: string[];
  evidence_gaps?: string[];
}

export type RecruiterMatch = RecruiterData;

// ─── UI State ────────────────────────────────────────────────────────────────

export type ActiveView =
  | "dashboard"
  | "strata"
  | "portfolio"
  | "graph"
  | "projects"
  | "ideas"
  | "review"
  | "domains"
  | "skills"
  | "evidence"
  | "resume"
  | "recruiter"
  | "timeline";
