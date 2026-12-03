import { SupabaseClient } from "@supabase/supabase-js";

export const STORAGE_BUCKET = "klass-files";
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * อัปโหลดไฟล์ขึ้น Supabase Storage Bucket (klass-files)
 * path ต้องขึ้นต้นด้วย userId ตาม RLS policy: <userId>/<category>/<scopeId>/<timestamp>_<filename>
 */
export async function uploadToStorage(
  supabase: SupabaseClient,
  userId: string,
  category: "assignments" | "submissions",
  scopeId: string,
  file: File
): Promise<{ path: string; signedUrl: string }> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`ไฟล์ "${file.name}" มีขนาดใหญ่เกิน 10 MB`);
  }

  const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const uniquePrefix = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const objectPath = `${userId}/${category}/${scopeId}/${uniquePrefix}_${cleanFileName}`;

  const { data: uploadData, error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(objectPath, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || undefined,
    });

  if (uploadError || !uploadData) {
    throw new Error(uploadError?.message || `ไม่สามารถอัปโหลดไฟล์ "${file.name}" ได้`);
  }

  const { data: signedData } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(uploadData.path, 3600);

  return {
    path: uploadData.path,
    signedUrl: signedData?.signedUrl || "",
  };
}

/**
 * สร้าง Signed URLs จาก object_path ของ private bucket (klass-files)
 */
export async function resolveFileUrls(
  supabase: SupabaseClient,
  paths: string[],
  expiresIn = 3600
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const storagePaths: string[] = [];

  for (const p of paths) {
    if (!p) continue;
    if (p.startsWith("http://") || p.startsWith("https://") || p.startsWith("data:")) {
      result[p] = p;
    } else {
      storagePaths.push(p);
    }
  }

  if (storagePaths.length === 0) return result;

  const uniquePaths = Array.from(new Set(storagePaths));
  const { data } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(uniquePaths, expiresIn);

  if (data) {
    for (const item of data) {
      if (item.path && item.signedUrl) {
        result[item.path] = item.signedUrl;
      }
    }
  }

  return result;
}

/**
 * ลบไฟล์ออกจาก Supabase Storage
 */
export async function deleteFromStorage(supabase: SupabaseClient, paths: string[]): Promise<void> {
  const storagePaths = paths.filter(
    (p) => p && !p.startsWith("http://") && !p.startsWith("https://") && !p.startsWith("data:")
  );
  if (storagePaths.length === 0) return;
  await supabase.storage.from(STORAGE_BUCKET).remove(storagePaths);
}
