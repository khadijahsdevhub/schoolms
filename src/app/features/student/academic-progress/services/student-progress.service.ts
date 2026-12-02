import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { apiConfig } from '../../../../core/config/api.config';

@Injectable({ providedIn: 'root' })
export class StudentProgressService {
  private readonly url = `${apiConfig.baseUrl}/StudentProgress`;

  constructor(private readonly http: HttpClient) {}

  mine() {
    return this.http.get<{ cgpa: number; earnedCredits: number }>(this.url + '/me');
  }
}
