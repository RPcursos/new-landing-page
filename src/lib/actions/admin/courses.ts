"use server";

import { revalidatePath } from "next/cache";
import { slugify } from "@/lib/format";
import { randomFileName, validateUpload } from "@/lib/security/uploads";
import { categorySchema, courseSchema, lessonSchema, materialLinkSchema, moduleSchema, uuidSchema } from "@/lib/validation/admin";
import { z } from "zod";
import { zodFieldErrors, type ActionResult } from "../types";
import { audit, dbError, withAdmin } from "./shared";

function revalidateCatalog(slug?: string) {
  revalidatePath("/", "layout");
  if (slug) revalidatePath(`/cursos/${slug}`);
}

// ============================================================ Categorias
export async function saveCategoryAction(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin(async ({ supabase }) => {
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const row = { ...parsed.data, slug: parsed.data.slug || slugify(parsed.data.name) };
    const query = id
      ? supabase.from("categories").update(row).eq("id", uuidSchema.parse(id)).select("id").single()
      : supabase.from("categories").insert(row).select("id").single();
    const { data, error } = await query;
    if (error || !data) return { ok: false, error: dbError(error) };
    await audit(supabase, id ? "category.updated" : "category.created", "category", data.id, { name: row.name });
    revalidateCatalog();
    revalidatePath("/admin/categorias");
    return { ok: true, message: "Categoria salva.", data: { id: data.id } };
  });
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(id);
    const { count } = await supabase.from("courses").select("id", { count: "exact", head: true }).eq("category_id", cid);
    if ((count ?? 0) > 0) return { ok: false, error: "Há cursos nesta categoria. Mova-os ou desative a categoria." };
    const { error } = await supabase.from("categories").delete().eq("id", cid);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "category.deleted", "category", cid);
    revalidateCatalog();
    revalidatePath("/admin/categorias");
    return { ok: true, message: "Categoria excluída." };
  });
}

// ============================================================ Cursos
function courseRow(d: z.output<typeof courseSchema>) {
  const { price, certificate_price, ...rest } = d;
  return {
    ...rest,
    slug: d.slug || slugify(d.title),
    workload_hours: d.workload_hours ?? null,
    price_cents: d.pricing_type === "free" ? 0 : d.pricing_type === "paid" ? price : price ?? null,
    certificate_price_cents: d.certificate_available ? certificate_price : null,
  };
}

export async function saveCourseAction(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin(async ({ supabase }) => {
    const parsed = courseSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
    const row = courseRow(parsed.data);
    const query = id
      ? supabase.from("courses").update(row).eq("id", uuidSchema.parse(id)).select("id, slug").single()
      : supabase.from("courses").insert({ ...row, status: "draft" }).select("id, slug").single();
    const { data, error } = await query;
    if (error || !data) return { ok: false, error: dbError(error) };
    await audit(supabase, id ? "course.updated" : "course.created", "course", data.id, { title: row.title });
    revalidateCatalog(data.slug);
    revalidatePath("/admin/cursos");
    return { ok: true, message: id ? "Curso atualizado." : "Curso criado como rascunho.", data: { id: data.id } };
  });
}

export async function setCourseStatusAction(id: string, status: "draft" | "published" | "archived"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(id);
    z.enum(["draft", "published", "archived"]).parse(status);
    const { data, error } = await supabase.from("courses").update({ status }).eq("id", cid).select("slug").single();
    if (error || !data) return { ok: false, error: dbError(error) };
    await audit(supabase, `course.${status}`, "course", cid);
    revalidateCatalog(data.slug);
    revalidatePath(`/admin/cursos/${cid}`);
    revalidatePath("/admin/cursos");
    const msg = { draft: "Curso movido para rascunho.", published: "Curso publicado.", archived: "Curso arquivado." }[status];
    return { ok: true, message: msg };
  });
}

/** Exclusão definitiva somente sem matrículas/certificados; caso contrário, arquivar. */
export async function deleteCourseAction(id: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(id);
    const { count } = await supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("course_id", cid);
    if ((count ?? 0) > 0) return { ok: false, error: "Este curso possui matrículas e não pode ser excluído. Arquive-o." };
    const { error } = await supabase.from("courses").delete().eq("id", cid);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "course.deleted", "course", cid);
    revalidateCatalog();
    revalidatePath("/admin/cursos");
    return { ok: true, message: "Curso excluído." };
  });
}

export async function duplicateCourseAction(id: string): Promise<ActionResult<{ id: string }>> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(id);
    const { data: src, error } = await supabase
      .from("courses")
      .select("*, course_modules(*, lessons(*, lesson_contents(*)))")
      .eq("id", cid)
      .single();
    if (error || !src) return { ok: false, error: dbError(error) };
    const { id: _id, created_at: _c, updated_at: _u, published_at: _p, legacy_id: _l, course_modules, ...fields } = src;
    let slug = `${src.slug}-copia`.slice(0, 80);
    for (let i = 2; i < 50; i++) {
      const { count } = await supabase.from("courses").select("id", { count: "exact", head: true }).eq("slug", slug);
      if (!count) break;
      slug = `${src.slug}-copia-${i}`.slice(0, 80);
    }
    const { data: copy, error: insError } = await supabase
      .from("courses")
      .insert({ ...fields, title: `${src.title} (cópia)`.slice(0, 200), slug, status: "draft", is_featured: false })
      .select("id")
      .single();
    if (insError || !copy) return { ok: false, error: dbError(insError) };
    for (const m of course_modules ?? []) {
      const { data: mod } = await supabase
        .from("course_modules")
        .insert({ course_id: copy.id, title: m.title, description: m.description, position: m.position })
        .select("id")
        .single();
      if (!mod) continue;
      for (const l of m.lessons ?? []) {
        const { data: lesson } = await supabase
          .from("lessons")
          .insert({
            module_id: mod.id,
            course_id: copy.id,
            title: l.title,
            description: l.description,
            content_type: l.content_type,
            duration_minutes: l.duration_minutes,
            position: l.position,
            is_required: l.is_required,
            is_preview: l.is_preview,
          })
          .select("id")
          .single();
        const c = l.lesson_contents;
        if (lesson && c) {
          await supabase.from("lesson_contents").insert({ lesson_id: lesson.id, body: c.body, video_url: c.video_url, external_url: c.external_url });
        }
      }
    }
    await audit(supabase, "course.duplicated", "course", copy.id, { source_id: cid });
    revalidatePath("/admin/cursos");
    return { ok: true, message: "Curso duplicado como rascunho. Materiais em arquivo não são copiados.", data: { id: copy.id } };
  });
}

export async function uploadCourseCoverAction(courseId: string, formData: FormData): Promise<ActionResult<{ url: string }>> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const checked = await validateUpload(formData.get("file"), "image");
    if (!checked.ok) return { ok: false, error: checked.error };
    const path = `${cid}/${randomFileName(checked.file.ext)}`;
    const { error } = await supabase.storage.from("course-covers").upload(path, checked.file.bytes, { contentType: checked.file.mime, upsert: false });
    if (error) return { ok: false, error: "Falha ao enviar a imagem." };
    const url = supabase.storage.from("course-covers").getPublicUrl(path).data.publicUrl;
    const { data, error: upError } = await supabase.from("courses").update({ cover_image_url: url }).eq("id", cid).select("slug").single();
    if (upError || !data) return { ok: false, error: dbError(upError) };
    await audit(supabase, "course.cover_uploaded", "course", cid);
    revalidateCatalog(data.slug);
    revalidatePath(`/admin/cursos/${cid}`);
    return { ok: true, message: "Capa atualizada.", data: { url } };
  });
}

// ============================================================ Módulos e aulas
async function courseSlug(supabase: Parameters<Parameters<typeof withAdmin>[0]>[0]["supabase"], courseId: string) {
  const { data } = await supabase.from("courses").select("slug").eq("id", courseId).single();
  return data?.slug;
}

export async function saveModuleAction(courseId: string, moduleId: string | null, input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const parsed = moduleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    if (moduleId) {
      const { error } = await supabase.from("course_modules").update(parsed.data).eq("id", uuidSchema.parse(moduleId)).eq("course_id", cid);
      if (error) return { ok: false, error: dbError(error) };
    } else {
      const { data: last } = await supabase.from("course_modules").select("position").eq("course_id", cid).order("position", { ascending: false }).limit(1).maybeSingle();
      const { error } = await supabase.from("course_modules").insert({ ...parsed.data, course_id: cid, position: (last?.position ?? -1) + 1 });
      if (error) return { ok: false, error: dbError(error) };
    }
    await audit(supabase, moduleId ? "module.updated" : "module.created", "course", cid, { title: parsed.data.title });
    revalidateCatalog(await courseSlug(supabase, cid));
    revalidatePath(`/admin/cursos/${cid}`);
    return { ok: true, message: "Módulo salvo." };
  });
}

export async function deleteModuleAction(courseId: string, moduleId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const mid = uuidSchema.parse(moduleId);
    const { count } = await supabase.from("lessons").select("id", { count: "exact", head: true }).eq("module_id", mid);
    if ((count ?? 0) > 0) return { ok: false, error: "Remova ou mova as aulas do módulo antes de excluí-lo." };
    const { error } = await supabase.from("course_modules").delete().eq("id", mid).eq("course_id", cid);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "module.deleted", "course", cid, { module_id: mid });
    revalidateCatalog(await courseSlug(supabase, cid));
    revalidatePath(`/admin/cursos/${cid}`);
    return { ok: true, message: "Módulo excluído." };
  });
}

/** Reordena módulos ou aulas: recebe a lista de ids na nova ordem. */
export async function reorderAction(kind: "modules" | "lessons", courseId: string, ids: string[]): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const list = z.array(uuidSchema).max(500).parse(ids);
    const table = kind === "modules" ? "course_modules" : "lessons";
    for (const [position, id] of list.entries()) {
      const { error } = await supabase.from(table).update({ position }).eq("id", id).eq("course_id", cid);
      if (error) return { ok: false, error: dbError(error) };
    }
    revalidateCatalog(await courseSlug(supabase, cid));
    revalidatePath(`/admin/cursos/${cid}`);
    return { ok: true, message: "Ordem atualizada." };
  });
}

export async function saveLessonAction(courseId: string, lessonId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const parsed = lessonSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const { body, video_url, external_url, ...lesson } = parsed.data;
    if (lesson.content_type === "video" && !video_url) return { ok: false, error: "Informe o link do vídeo.", fieldErrors: { video_url: ["Informe o link do vídeo."] } };
    if (lesson.content_type === "external_link" && !external_url) return { ok: false, error: "Informe o link externo.", fieldErrors: { external_url: ["Informe o link externo."] } };
    const { data: mod } = await supabase.from("course_modules").select("id").eq("id", lesson.module_id).eq("course_id", cid).maybeSingle();
    if (!mod) return { ok: false, error: "Módulo inválido para este curso." };

    let id = lessonId ? uuidSchema.parse(lessonId) : null;
    if (id) {
      const { error } = await supabase.from("lessons").update({ ...lesson, duration_minutes: lesson.duration_minutes ?? null }).eq("id", id).eq("course_id", cid);
      if (error) return { ok: false, error: dbError(error) };
    } else {
      const { data: last } = await supabase.from("lessons").select("position").eq("module_id", lesson.module_id).order("position", { ascending: false }).limit(1).maybeSingle();
      const { data, error } = await supabase
        .from("lessons")
        .insert({ ...lesson, duration_minutes: lesson.duration_minutes ?? null, course_id: cid, position: (last?.position ?? -1) + 1 })
        .select("id")
        .single();
      if (error || !data) return { ok: false, error: dbError(error) };
      id = data.id;
    }
    const { error: cError } = await supabase.from("lesson_contents").upsert({ lesson_id: id, body, video_url, external_url });
    if (cError) return { ok: false, error: dbError(cError) };
    await audit(supabase, lessonId ? "lesson.updated" : "lesson.created", "lesson", id, { course_id: cid, title: lesson.title });
    revalidateCatalog(await courseSlug(supabase, cid));
    revalidatePath(`/admin/cursos/${cid}`);
    revalidatePath("/aluno", "layout");
    return { ok: true, message: "Aula salva.", data: { id } };
  });
}

export async function deleteLessonAction(courseId: string, lessonId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const lid = uuidSchema.parse(lessonId);
    const { count } = await supabase.from("lesson_progress").select("id", { count: "exact", head: true }).eq("lesson_id", lid).eq("completed", true);
    if ((count ?? 0) > 0) {
      return { ok: false, error: "Há alunos que já concluíram esta aula. Marque-a como opcional em vez de excluir, para preservar o histórico." };
    }
    const { data: mats } = await supabase.from("lesson_materials").select("storage_path").eq("lesson_id", lid);
    const paths = (mats ?? []).map((m) => m.storage_path).filter((p): p is string => !!p);
    const { error } = await supabase.from("lessons").delete().eq("id", lid).eq("course_id", cid);
    if (error) return { ok: false, error: dbError(error) };
    if (paths.length) await supabase.storage.from("lesson-materials").remove(paths);
    await audit(supabase, "lesson.deleted", "lesson", lid, { course_id: cid });
    revalidateCatalog(await courseSlug(supabase, cid));
    revalidatePath(`/admin/cursos/${cid}`);
    return { ok: true, message: "Aula excluída." };
  });
}

export async function uploadLessonMaterialAction(courseId: string, lessonId: string, formData: FormData): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const lid = uuidSchema.parse(lessonId);
    const title = z.string().trim().min(1, "Informe o título.").max(200).safeParse(formData.get("title"));
    if (!title.success) return { ok: false, error: "Informe o título do material." };
    const checked = await validateUpload(formData.get("file"), "material");
    if (!checked.ok) return { ok: false, error: checked.error };
    const path = `${cid}/${lid}/${randomFileName(checked.file.ext)}`;
    const { error } = await supabase.storage.from("lesson-materials").upload(path, checked.file.bytes, { contentType: checked.file.mime });
    if (error) return { ok: false, error: "Falha ao enviar o arquivo." };
    const { error: insError } = await supabase.from("lesson_materials").insert({ lesson_id: lid, course_id: cid, title: title.data, storage_path: path });
    if (insError) {
      await supabase.storage.from("lesson-materials").remove([path]);
      return { ok: false, error: dbError(insError) };
    }
    await audit(supabase, "material.uploaded", "lesson", lid, { title: title.data, size: checked.file.size });
    revalidatePath(`/admin/cursos/${cid}`);
    return { ok: true, message: "Material enviado." };
  });
}

export async function addMaterialLinkAction(courseId: string, lessonId: string, input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const lid = uuidSchema.parse(lessonId);
    const parsed = materialLinkSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const { error } = await supabase.from("lesson_materials").insert({ lesson_id: lid, course_id: cid, ...parsed.data });
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "material.linked", "lesson", lid, { title: parsed.data.title });
    revalidatePath(`/admin/cursos/${cid}`);
    return { ok: true, message: "Link adicionado." };
  });
}

export async function deleteMaterialAction(courseId: string, materialId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const cid = uuidSchema.parse(courseId);
    const mid = uuidSchema.parse(materialId);
    const { data, error } = await supabase.from("lesson_materials").delete().eq("id", mid).eq("course_id", cid).select("storage_path, lesson_id").single();
    if (error || !data) return { ok: false, error: dbError(error) };
    if (data.storage_path) await supabase.storage.from("lesson-materials").remove([data.storage_path]);
    await audit(supabase, "material.deleted", "lesson", data.lesson_id, { material_id: mid });
    revalidatePath(`/admin/cursos/${cid}`);
    return { ok: true, message: "Material removido." };
  });
}
