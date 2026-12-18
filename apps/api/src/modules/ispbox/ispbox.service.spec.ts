import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of } from 'rxjs';
import { IspboxService } from './ispbox.service';

describe('IspboxService', () => {
  it('shares one token request across concurrent callers', async () => {
    const post = jest
      .fn()
      .mockReturnValue(of({ data: { access_token: 'ispbox-token' } }));
    const http = {
      post,
    } as unknown as HttpService;
    const config = new ConfigService({
      ISPBOX_BASE_URL: 'https://ispbox.example',
      ISPBOX_CLIENT_ID: 'client-id',
      ISPBOX_CLIENT_SECRET: 'client-secret',
    });
    const service = new IspboxService(http, config);

    await expect(
      Promise.all([
        service.getAccessToken(),
        service.getAccessToken(),
        service.getAccessToken(),
      ]),
    ).resolves.toEqual(['ispbox-token', 'ispbox-token', 'ispbox-token']);
    expect(post).toHaveBeenCalledTimes(1);
  });
});
