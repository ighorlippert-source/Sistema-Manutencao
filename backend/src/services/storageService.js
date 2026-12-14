const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");

const MIME_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Remove espaços extras e aspas acidentais copiadas do .env para o Render
function cleanEnv(value) {
  if (!value) return "";
  return value.trim().replace(/^["']|["']$/g, "").trim();
}

function getSupabaseClient() {
  const supabaseUrl = cleanEnv(process.env.SUPABASE_URL).replace(/\/+$/, "");
  const supabaseKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Variáveis SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY não configuradas."
    );
  }

  try {
    const parsed = new URL(supabaseUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("protocolo inválido");
    }
  } catch {
    const preview =
      supabaseUrl.startsWith("eyJ") || supabaseUrl.startsWith("sb_")
        ? `[PARECE UMA CHAVE DE API: ${supabaseUrl.slice(0, 12)}...]`
        : JSON.stringify(supabaseUrl.slice(0, 60));

    throw new Error(
      `SUPABASE_URL inválida no ambiente (tamanho=${supabaseUrl.length}, início=${preview}).`
    );
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function getBucketName() {
  return cleanEnv(process.env.SUPABASE_BUCKET) || "equipamentos";
}

// Envia o buffer da imagem para o bucket e retorna a URL pública
async function uploadEquipmentImage(file) {
  const supabase = getSupabaseClient();
  const bucket = getBucketName();

  const extension = MIME_EXTENSIONS[file.mimetype] || "jpg";
  const fileName = `${Date.now()}-${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(fileName, new Uint8Array(file.buffer), {
      contentType: file.mimetype,
      upsert: false,
    });

  if (error) {
    const rawKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
    console.error("[Storage] Detalhes da falha no Supabase:", {
      url: cleanEnv(process.env.SUPABASE_URL),
      bucket,
      keyPrefix: rawKey.slice(0, 10),
      keyLength: rawKey.length,
      fileName,
      mimetype: file.mimetype,
      fileSize: file.size,
      statusCode: error.statusCode,
      errorName: error.name,
      errorDetail: error.error,
      message: error.message,
    });
    throw new Error(`Falha ao enviar imagem para o Supabase: ${error.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(fileName);
  return data.publicUrl;
}

// Remove uma imagem antiga do bucket usando a URL pública salva no banco
async function deleteEquipmentImage(photoUrl) {
  if (!photoUrl) return;

  const supabase = getSupabaseClient();
  const bucket = getBucketName();
  const marker = `/storage/v1/object/public/${bucket}/`;

  if (!photoUrl.includes(marker)) return;

  const filePath = photoUrl.split(marker)[1];
  if (!filePath) return;

  const { error } = await supabase.storage.from(bucket).remove([filePath]);
  if (error) {
    console.warn("[Storage] Não foi possível remover imagem antiga:", error.message);
  }
}

module.exports = {
  uploadEquipmentImage,
  deleteEquipmentImage,
};
