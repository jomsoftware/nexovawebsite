<?php
namespace App\Controllers;

use App\Support\Content;
use App\Support\Db;
use App\Support\Settings;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\Views\Twig;

final class SiteController
{
    public function __construct(private Twig $view, private Content $content, private Settings $settings) {}

    private function baseUrl(): string
    {
        return rtrim($_ENV['SITE_URL'] ?? 'https://nexovaph.com', '/');
    }

    private static function clip(string $text, int $max = 158): string
    {
        $text = trim(preg_replace('/\s+/', ' ', $text));
        if (mb_strlen($text) <= $max) {
            return $text;
        }
        return rtrim(mb_substr($text, 0, mb_strrpos(mb_substr($text, 0, $max - 1), ' ')), " ,.;:") . '…';
    }

    private static function ld(array $data): string
    {
        $strip = function (array $a) use (&$strip): array {
            foreach ($a as $k => $v) {
                if ($v === null) {
                    unset($a[$k]);
                } elseif (is_array($v)) {
                    $a[$k] = $strip($v);
                }
            }
            return $a;
        };
        return json_encode($strip($data) + ['@context' => 'https://schema.org'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
    }

    /** Variables every public page needs. */
    private function common(array $seo): array
    {
        $s = $this->settings->all();
        $base = $this->baseUrl();
        return [
            's' => $s,
            'industries' => $this->content->industries(),
            'seo' => $seo + [
                'og_image' => $base . '/assets/og.jpg', 'og_w' => 1200, 'og_h' => 630,
                'og_alt' => 'Solar panels across a hillside solar farm', 'og_type' => 'website', 'jsonld' => [],
            ],
            'site_url' => $base,
            'asset_v' => substr(md5_file(__DIR__ . '/../../public/assets/site.css') . md5_file(__DIR__ . '/../../public/assets/site.js'), 0, 10),
        ];
    }

    private function org(array $s): array
    {
        $base = $this->baseUrl();
        return [
            '@type' => 'ProfessionalService', '@id' => $base . '/#org', 'name' => 'Nexova', 'url' => $base . '/',
            'logo' => $base . '/assets/logo.png', 'image' => $base . '/assets/og.jpg',
            'email' => $s['contact_email'] ?? null, 'telephone' => ($s['contact_phone'] ?? '') ?: null,
            'description' => $s['seo_description'] ?? '', 'areaServed' => ['@type' => 'Country', 'name' => 'Philippines'],
            'address' => ['@type' => 'PostalAddress', 'addressCountry' => 'PH'],
            'contactPoint' => [
                '@type' => 'ContactPoint', 'contactType' => 'sales', 'email' => $s['contact_email'] ?? null,
                'telephone' => ($s['contact_phone'] ?? '') ?: null, 'areaServed' => 'PH', 'availableLanguage' => ['en', 'fil'],
            ],
            'knowsAbout' => array_merge(['Agentic AI', 'Intelligent automation'], array_column($this->content->aiServices(), 'title')),
            'hasOfferCatalog' => [
                '@type' => 'OfferCatalog', 'name' => 'Capabilities',
                'itemListElement' => array_map(fn($c) => [
                    '@type' => 'Offer', 'itemOffered' => ['@type' => 'Service', 'name' => $c['title'], 'description' => $c['body']],
                ], $this->content->aiServices()),
            ],
        ];
    }

    public function home(Request $req, Response $res): Response
    {
        $base = $this->baseUrl();
        $s = $this->settings->all();
        $desc = $s['seo_description'] ?? $s['hero_lede'] ?? '';
        $data = $this->common([
            'title' => $s['seo_title'] ?? 'Nexova',
            'description' => $desc,
            'canonical' => $base . '/',
            'jsonld' => [
                self::ld($this->org($s)),
                self::ld(['@type' => 'WebSite', 'name' => 'Nexova', 'url' => $base . '/', 'inLanguage' => 'en-PH', 'publisher' => ['@id' => $base . '/#org']]),
            ],
        ]);
        return $this->view->render($res, 'site.twig', $data + ['steps' => $this->content->steps(), 'caps' => $this->content->aiServices()]);
    }

    /** Industry pages were retired; send old links (and their search ranking) to the industries section. */
    public function industry(Request $req, Response $res): Response
    {
        return $res->withStatus(301)->withHeader('Location', '/#industries');
    }

    /** Static legal pages: privacy, cookies, terms, disclaimer. */
    public function legal(Request $req, Response $res, array $args): Response
    {
        $titles = ['privacy' => 'Privacy Policy', 'cookies' => 'Cookie Policy', 'terms' => 'Terms of Use', 'disclaimer' => 'Website Disclaimer'];
        $page = $args['page'];
        $data = $this->common([
            'title' => $titles[$page] . ' | Nexova',
            'description' => $titles[$page] . ' for the Nexova website.',
            'canonical' => $this->baseUrl() . '/' . $page,
        ]);
        return $this->view->render($res, 'legal.twig', $data + ['contact_href' => '/#contact', 'body_class' => 'page-plain', 'page' => $page, 'doc' => ['title' => $titles[$page]], 'updated' => '5 December 2026']);
    }

    public function sitemap(Request $req, Response $res): Response
    {
        $base = $this->baseUrl();
        $paths = ['/', '/privacy', '/cookies', '/terms', '/disclaimer'];
        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        $mod = date('Y-m-d', max(filemtime(__DIR__ . '/../../templates/site.twig'), filemtime(__DIR__ . '/../../public/assets/site.css')));
        foreach ($paths as $p) {
            $xml .= '  <url><loc>' . htmlspecialchars($base . $p, ENT_XML1) . '</loc><lastmod>' . $mod . '</lastmod></url>' . "\n";
        }
        $res->getBody()->write($xml . '</urlset>' . "\n");
        return $res->withHeader('Content-Type', 'application/xml; charset=utf-8')->withHeader('Cache-Control', 'public, max-age=3600');
    }

    public function robots(Request $req, Response $res): Response
    {
        $res->getBody()->write("User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /uploads/\n\nSitemap: " . $this->baseUrl() . "/sitemap.xml\n");
        return $res->withHeader('Content-Type', 'text/plain; charset=utf-8')->withHeader('Cache-Control', 'public, max-age=3600');
    }

    /** Branded 404, kept out of the index. */
    public function notFound(Request $req, Response $res): Response
    {
        $data = $this->common([
            'title' => 'Page not found | Nexova',
            'description' => 'The page you were looking for is not on the Nexova site.',
            'canonical' => $this->baseUrl() . '/',
            'robots' => 'noindex,follow',
        ]);
        return $this->view->render($res->withStatus(404), 'notfound.twig', $data + ['contact_href' => '/#contact', 'body_class' => 'page-plain']);
    }

    /** Serve admin-uploaded files from the data volume. */
    public function upload(Request $req, Response $res, array $args): Response
    {
        $file = basename($args['file']);
        $path = Db::dataDir() . '/uploads/' . $file;
        if (!is_file($path)) {
            return $res->withStatus(404);
        }
        $types = ['png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'webp' => 'image/webp', 'svg' => 'image/svg+xml'];
        $type = $types[strtolower(pathinfo($file, PATHINFO_EXTENSION))] ?? null;
        if (!$type) {
            return $res->withStatus(404);
        }
        $res->getBody()->write(file_get_contents($path));
        return $res->withHeader('Content-Type', $type)->withHeader('Cache-Control', 'public, max-age=86400')
            ->withHeader('X-Content-Type-Options', 'nosniff')
            ->withHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    }
}
