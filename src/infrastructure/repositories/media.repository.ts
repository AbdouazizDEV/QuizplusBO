import type { UploadImageInput, UploadImageResult } from '@domain/entities/media';
import type { MediaRepository } from '@domain/ports/repositories';
import { apiClient } from '../http/api-client';
import { Endpoints } from '../http/endpoints';

interface UploadResp {
  ok: boolean;
  secure_url: string;
}

export class HttpMediaRepository implements MediaRepository {
  async uploadImage(input: UploadImageInput): Promise<UploadImageResult> {
    const res = await apiClient.post<UploadResp>(Endpoints.media.uploadImage, input);
    return { secure_url: res.secure_url };
  }

  async uploadImageFile(file: File, ownerId: string): Promise<UploadImageResult> {
    const form = new FormData();
    form.append('file', file);
    form.append('owner_id', ownerId);
    const res = await apiClient.postForm<UploadResp>(Endpoints.media.uploadImageFile, form);
    return { secure_url: res.secure_url };
  }
}

export const mediaRepository: MediaRepository = new HttpMediaRepository();
