<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Laravel\Socialite\Facades\Socialite;

class GoogleAuthController extends Controller
{
    public function redirect()
    {
        return Socialite::driver('google')->stateless()->redirect();
    }

    public function callback()
    {
        $g = Socialite::driver('google')->stateless()->user();

        $user = User::where('google_id', $g->getId())
            ->orWhere('email', $g->getEmail())
            ->first();

        if ($user) {
            $user->update(['google_id' => $g->getId()]); // ربط الحساب لو موجود بالإيميل
        } else {
            $user = User::create([
                'name'              => $g->getName(),
                'email'             => $g->getEmail(),
                'google_id'         => $g->getId(),
                'email_verified_at' => now(),
            ]);
        }

        $token = $user->createToken('google-login')->plainTextToken;

        return redirect(config('app.frontend_url') . '/auth/callback?token=' . $token);
    }
}
