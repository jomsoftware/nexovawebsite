<?php
namespace App\Support;

/** Editable site copy, grouped for the admin settings screen. type: text | textarea */
final class SettingsSchema
{
    public static function groups(): array
    {
        $story = [];
        foreach ([1, 2, 3, 4] as $n) {
            $story["story{$n}_label"] = ["Chapter $n: label", 'text'];
            $story["story{$n}_title"] = ["Chapter $n: heading", 'text'];
            $story["story{$n}_body"] = ["Chapter $n: text", 'textarea'];
        }
        return [
            'General' => [
                'site_title' => ['Site / page title', 'text'],
                'footer_tagline' => ['Footer tagline', 'text'],
                'footer_copyright' => ['Footer copyright line', 'text'],
            ],
            'Hero' => [
                'hero_kicker' => ['Small line above the heading', 'text'],
                'hero_line1' => ['Heading, line 1', 'text'],
                'hero_line2' => ['Heading, line 2', 'text'],
                'hero_accent' => ['Heading, line 3 (blue)', 'text'],
                'hero_lede' => ['Intro text', 'textarea'],
                'hero_cta' => ['Button text', 'text'],
                'ticker' => ['Scrolling band (words separated by commas)', 'text'],
            ],
            'Approach' => [
                'approach_title' => ['Heading', 'text'],
                'approach_lede' => ['Intro text', 'textarea'],
            ],
            'Scroll story (four chapters)' => $story,
            'Capabilities (the list itself is under Capabilities)' => [
                'caps_title' => ['Heading', 'text'],
            ],
            'Agent demo' => [
                'lab_title' => ['Heading', 'text'],
                'lab_lede' => ['Intro text', 'textarea'],
            ],
            'Selected work' => [
                'work_title' => ['Heading', 'text'],
                'work_lede' => ['Intro text', 'textarea'],
            ],
            'Industries (the tabs are under Industries)' => [
                'industries_title' => ['Heading', 'text'],
            ],
            'Purpose (delivery steps are under How we work steps)' => [
                'about_title' => ['Heading', 'text'],
                'about_vision' => ['Vision', 'textarea'],
                'about_mission' => ['Mission', 'textarea'],
                'about_responsible' => ['Responsible by design', 'textarea'],
                'about_deliver' => ['How we deliver', 'textarea'],
            ],
            'Search engines (SEO)' => [
                'seo_title' => ['Home page title (about 60 characters)', 'text'],
                'seo_description' => ['Home page description (up to 160 characters)', 'textarea'],
            ],
            'Contact section' => [
                'contact_title' => ['Heading', 'text'],
                'contact_lede' => ['Intro text', 'textarea'],
                'contact_email' => ['Email', 'text'],
                'contact_phone' => ['Phone (leave empty to hide)', 'text'],
                'contact_office' => ['Location', 'text'],
            ],
        ];
    }

    public static function keys(): array
    {
        return array_merge(...array_map('array_keys', array_values(self::groups())));
    }
}
