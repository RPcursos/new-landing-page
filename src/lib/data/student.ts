import "server-only";
import { createClient } from "@/lib/supabase/server";

export type StudentEnrollment = {
  id: string;
  status: "active" | "completed" | "suspended" | "revoked" | "expired";
  enrolled_at: string;
  expires_at: string | null;
  completed_at: string | null;
  progress_percent: number;
  completed_lessons: number;
  total_required_lessons: number;
  last_accessed_lesson_id: string | null;
  last_accessed_at: string | null;
  course: {
    id: string;
    title: string;
    slug: string;
    cover_image_url: string | null;
    workload_hours: number | null;
    workload_label: string | null;
    certificate_available: boolean;
    certificate_price_cents: number | null;
    status: string;
    category: { name: string } | null;
  } | null;
};

export function isEnrollmentAccessible(e: Pick<StudentEnrollment, "status" | "expires_at">) {
  return (e.status === "active" || e.status === "completed") && (!e.expires_at || new Date(e.expires_at) > new Date());
}

export function enrollmentStatusLabel(e: Pick<StudentEnrollment, "status" | "expires_at" | "progress_percent">) {
  if (e.status === "active" && e.expires_at && new Date(e.expires_at) <= new Date()) return "Acesso expirado";
  switch (e.status) {
    case "completed":
      return "Concluído";
    case "suspended":
      return "Suspenso";
    case "revoked":
      return "Revogado";
    case "expired":
      return "Acesso expirado";
    default:
      return Number(e.progress_percent) > 0 ? "Em andamento" : "Não iniciado";
  }
}

export async function getMyEnrollments(userId: string): Promise<StudentEnrollment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("enrollments")
    .select(
      "id, status, enrolled_at, expires_at, completed_at, progress_percent, completed_lessons, total_required_lessons, last_accessed_lesson_id, last_accessed_at, course:courses(id, title, slug, cover_image_url, workload_hours, workload_label, certificate_available, certificate_price_cents, status, category:categories(name))",
    )
    .eq("student_id", userId)
    .order("last_accessed_at", { ascending: false, nullsFirst: false })
    .order("enrolled_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as StudentEnrollment[];
}

export async function getMyCertificates(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("certificates")
    .select("id, verification_code, status, issued_at, revoked_at, revocation_reason, certificate_snapshot, course:courses(title, slug)")
    .eq("student_id", userId)
    .order("issued_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getRecentActivity(userId: string, limit = 6) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("lesson_progress")
    .select("id, completed, completed_at, last_accessed_at, lesson:lessons(id, title), enrollment:enrollments!inner(student_id, course:courses(title, slug))")
    .eq("enrollment.student_id", userId)
    .not("last_accessed_at", "is", null)
    .order("last_accessed_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

export type LearningCourse = Awaited<ReturnType<typeof getLearningCourse>>;

/** Curso + estrutura + progresso para o ambiente de estudo. RLS garante o isolamento. */
export async function getLearningCourse(userId: string, slug: string) {
  const supabase = await createClient();
  const { data: course } = await supabase
    .from("courses")
    .select("id, title, slug, cover_image_url, workload_hours, workload_label, certificate_available, certificate_price_cents, certificate_release_mode, status, modules:course_modules(id, title, description, position, lessons(id, title, description, content_type, duration_minutes, position, is_required))")
    .eq("slug", slug)
    .maybeSingle();
  if (!course) return null;
  course.modules.sort((a, b) => a.position - b.position);
  for (const m of course.modules) m.lessons.sort((a, b) => a.position - b.position);

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, status, enrolled_at, expires_at, completed_at, progress_percent, completed_lessons, total_required_lessons, last_accessed_lesson_id")
    .eq("course_id", course.id)
    .eq("student_id", userId)
    .maybeSingle();

  const { data: progress } = enrollment
    ? await supabase.from("lesson_progress").select("lesson_id, completed, completed_at, last_accessed_at").eq("enrollment_id", enrollment.id)
    : { data: [] };

  const lessons = course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id, moduleTitle: m.title })));
  const completed = new Set((progress ?? []).filter((p) => p.completed).map((p) => p.lesson_id));
  return { course, enrollment, lessons, completed };
}
