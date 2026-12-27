<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Support\Facades\Config;

/** One transactional email: a heading, a sentence and one link. */
final class AuthMail extends Mailable
{
    public function __construct(
        public readonly string $heading,
        public readonly string $body,
        public readonly string $action,
        public readonly string $link,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->heading.' · '.Config::string('app.name'));
    }

    public function content(): Content
    {
        return new Content(htmlString: sprintf(
            '<h1>%s</h1><p>%s</p><p><a href="%s">%s</a></p><p>If you did not ask for this, ignore this email.</p>',
            e($this->heading),
            e($this->body),
            e($this->link),
            e($this->action),
        ));
    }
}
