const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");

const MIME_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

// Inicializa o cliente usando as variáveis do .env / Render
function getSupabaseClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Variáveis SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY não configuradas."
    );
  }

  return createClient(supabaseUrl, supabaseKey);
}

function getBucketName() {
  return process.env.SUPABASE_BUCKET || "equipamentos";
}

// Envia o buffer da imagem para o bucket e retorna a URL pública
async function uploadEquipmentImage(file) {
  const supabase = getSupabaseClient();
  const bucket = getBucketName();

  // Gera nome único para evitar sobrescrever arquivos ou problemas com acentos/espaços
  const extension = MIME_EXTENSIONS[file.mimetype] || "jpg";
  const fileName = `${Date.now()}-${crypto.randomUUID()}.${extension}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(fileName, file.buffer, {
      contentType: file.mimetype, // Garante que o navegador exiba a imagem em vez de baixar
      upsert: false,
    });

  if (error) {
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
