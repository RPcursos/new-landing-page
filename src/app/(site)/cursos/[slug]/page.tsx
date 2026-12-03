import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseView } from "@/components/course/course-view";
import { getPublishedCourseBySlug, getRelatedCourses } from "@/lib/data/courses";
import { getSiteSettings } from "@/lib/settings";

export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<"/cursos/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const course = await getPublishedCourseBySlug(slug);
  if (!course) return { title: "Curso não encontrado", robots: { index: false } };
  const description = course.short_description ?? course.description?.slice(0, 160) ?? undefined;
  return {
    title: course.title,
    description,
    alternates: { canonical: `/cursos/${course.slug}` },
    openGraph: { title: course.title, description, type: "website", images: course.cover_image_url ? [course.cover_image_url] : undefined },
  };
}

export default async function CoursePage({ params }: PageProps<"/cursos/[slug]">) {
  const { slug } = await params;
  const [course, settings] = await Promise.all([getPublishedCourseBySlug(slug), getSiteSettings()]);
  if (!course) notFound();
  const related = await getRelatedCourses(course, 3);
  return <CourseView course={course} related={related} settings={settings} />;
}

