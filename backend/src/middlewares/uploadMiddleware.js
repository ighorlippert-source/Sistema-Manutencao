const multer = require("multer");

// Mantém o arquivo na memória RAM (req.file.buffer) em vez de salvar no disco do Render
const storage = multer.memoryStorage();

// Tipos de imagem aceitos
const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Limite de 5 MB em bytes (5 * 1024 KB * 1024 bytes)
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true); // Arquivo aceito
    } else {
      cb(
        new Error("Formato inválido. Envie apenas imagens JPG, PNG ou WEBP."),
        false
      );
    }
  },
});

// Wrapper para capturar erros do Multer e devolver HTTP 400 em vez de erro 500
function uploadEquipmentPhoto(req, res, next) {
  upload.single("photo")(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        console.warn("[Upload] Arquivo rejeitado: excedeu 5 MB.");
        return res.status(400).json({
          error: "A imagem é muito grande. O tamanho máximo permitido é 5 MB.",
        });
      }

      console.warn("[Upload] Erro do Multer:", err.message);
      return res.status(400).json({
        error: `Erro ao processar o arquivo: ${err.message}`,
      });
    }

    // Erro lançado pelo fileFilter (ex.: PDF ou executável)
    console.warn("[Upload] Tipo de arquivo rejeitado:", err.message);
    return res.status(400).json({ error: err.message });
  });
}

module.exports = { uploadEquipmentPhoto };
