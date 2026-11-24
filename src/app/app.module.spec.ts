import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { BrowserModule } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { AppModule } from './app.module';
import { AuthInterceptor } from './interceptors/auth.interceptor';

describe('AppModule', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppModule]
    });
    TestBed.overrideModule(AppModule, {
      remove: { imports: [BrowserModule] }
    });
  });

  it('should register the AuthInterceptor as an HTTP interceptor', () => {
    const interceptors = TestBed.inject(HTTP_INTERCEPTORS);

    expect(interceptors.some(interceptor => interceptor instanceof AuthInterceptor)).toBeTrue();
  });
});
