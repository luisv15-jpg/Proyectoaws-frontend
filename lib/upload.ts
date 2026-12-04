import { IS_DEMO } from './demo/config';

// El SDK de AWS pesa varios MB: se carga solo cuando hace falta subir una imagen (nunca en la demo).
async function getS3() {
  const { default: AWS } = await import('aws-sdk');
  AWS.config.update({
    region: process.env.NEXT_PUBLIC_AWS_REGION,
    accessKeyId: process.env.NEXT_PUBLIC_AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.NEXT_PUBLIC_AWS_SECRET_ACCESS_KEY,
  });
  return new AWS.S3();
}

/** Modo demo: en lugar de subir a S3, reduce la imagen y la guarda en el navegador como data URL. */
function toDemoDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Solo se permiten imágenes'));
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo leer la imagen')); };
    img.src = url;
  });
}

export async function uploadToS3(file: File, folder: string = 'products'): Promise<string> {
  if (IS_DEMO) return toDemoDataUrl(file);
  return new Promise((resolve, reject) => {
    // Validar tipo de archivo
    if (!file.type.startsWith('image/')) {
      reject(new Error('Solo se permiten imágenes'));
      return;
    }

    // Validar tamaño (máximo 2MB para avatar)
    if (file.size > 2 * 1024 * 1024) {
      reject(new Error('La imagen no puede superar los 2MB'));
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const buffer = e.target?.result as ArrayBuffer;
      const fileName = `${Date.now()}-${file.name.replace(/\s/g, '-')}`;
      const key = `${folder}/${fileName}`;
      
      const params = {
        Bucket: process.env.NEXT_PUBLIC_S3_BUCKET_NAME!,
        Key: key,
        Body: Buffer.from(buffer),
        ContentType: file.type,
        ACL: 'public-read',
      };
      
      try {
        const s3 = await getS3();
        const result = await s3.upload(params).promise();
        resolve(result.Location);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
}