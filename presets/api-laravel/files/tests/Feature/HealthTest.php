<?php

it('answers the health probe', function () {
    $this->getJson('/api/v1/ping')->assertOk()->assertJsonPath('data.ok', true);
});
