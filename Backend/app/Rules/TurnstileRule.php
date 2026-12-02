<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TurnstileRule implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        // تعطيل الفحص (مفيد في الاختبارات الآلية فقط)
        if (! config('services.turnstile.enabled')) {
            return;
        }

        if (empty($value) || ! is_string($value)) {
            $fail('يرجى إكمال التحقق الأمني.');
            return;
        }

        try {
            $response = Http::asForm()
                ->timeout(5)
                ->post(config('services.turnstile.url'), [
                    'secret'   => config('services.turnstile.secret'),
                    'response' => $value,
                    'remoteip' => request()->ip(),
                ]);
        } catch (\Throwable $e) {
            Log::error('Turnstile request failed', ['error' => $e->getMessage()]);
            $fail('تعذر التحقق الأمني حالياً، حاول مرة أخرى بعد قليل.');
            return;
        }

        if (! $response->successful() || ! $response->json('success')) {
            Log::warning('Turnstile verification failed', [
                'codes' => $response->json('error-codes'),
                'ip'    => request()->ip(),
            ]);
            $fail('فشل التحقق الأمني، حاول مرة أخرى.');
        }
    }
}