<?php
namespace App\Controllers;

use App\Support\Content;
use App\Support\Db;
use App\Support\Settings;
use Psr\Http\Message\ResponseInterface as Response;
use Psr\Http\Message\ServerRequestInterface as Request;
use Slim\Exception\HttpNotFoundException;
use Slim\Views\Twig;

final class SiteController
{
    /** Alt text for the industry photos in public/assets/photos/{slug}.jpg (see CREDITS.txt). */
    private const PHOTO_ALT = [
        'energy-power' => 'Solar panels across a hillside solar farm',
        'local-government' => 'Aerial view of a riverside town',
        'healthcare-clinics' => 'Dentist treating a patient in a dental clinic',
        'retail-distribution' => 'Shelves of goods at a neighbourhood store',
        'banking-finance' => 'Hand signing a document with a pen',
        'manufacturing-bpo' => 'Workshop floor of a manufacturing plant',
        'sports-recreation' => 'Badminton player returning a shot on an indoor court',
    ];

    /** Sample readings for the digital-twin section of an industry page. Only these slugs get a twin. */
    private const TWIN = [
        'energy-power' => [
            ['label' => 'Plant output', 'value' => 38.4, 'unit' => 'MW', 'decimals' => 1],
            ['label' => 'River level at intake', 'value' => 2.1, 'unit' => 'm', 'decimals' => 1],
            ['label' => 'Inverters online', 'value' => 96, 'unit' => 'of 98', 'decimals' => 0],
        ],
        'manufacturing-bpo' => [
            ['label' => 'Line output', 'value' => 640, 'unit' => 'units/h', 'decimals' => 0],
            ['label' => 'Machines running', 'value' => 23, 'unit' => 'of 24', 'decimals' => 0],
            ['label' => 'Open work orders', 'value' => 7, 'unit' => '', 'decimals' => 0],
        ],
    ];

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
        return json_encode($data + ['@context' => 'https://schema.org'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP);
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
            'email' => $s['contact_email'] ?? null, 'telephone' => $s['contact_phone'] ?? null,
            'description' => $s['seo_description'] ?? '', 'areaServed' => ['@type' => 'Country', 'name' => 'Philippines'],
            'address' => ['@type' => 'PostalAddress', 'addressCountry' => 'PH'],
            'contactPoint' => [
                '@type' => 'ContactPoint', 'contactType' => 'sales', 'email' => $s['contact_email'] ?? null,
                'telephone' => $s['contact_phone'] ?? null, 'areaServed' => 'PH', 'availableLanguage' => ['en', 'fil'],
            ],
            'knowsAbout' => array_merge(['Digital twins', 'Digital transformation'], array_column($this->content->aiServices(), 'title')),
            'hasOfferCatalog' => [
                '@type' => 'OfferCatalog', 'name' => 'Industry applications',
                'itemListElement' => array_map(fn($i) => [
                    '@type' => 'Offer', 'itemOffered' => [
                        '@type' => 'Service', 'name' => $i['title'] . ' applications', 'url' => $base . '/industries/' . $i['slug'],
                    ],
                ], $this->content->industries()),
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
                self::ld([
                    '@type' => 'ItemList', 'name' => 'Industries Nexova builds applications for',
                    'itemListElement' => array_map(fn($i, $n) => [
                        '@type' => 'ListItem', 'position' => $n + 1, 'name' => $i['title'], 'url' => $base . '/industries/' . $i['slug'],
                    ], $this->content->industries(), array_keys($this->content->industries())),
                ]),
            ],
        ]);
        return $this->view->render($res, 'site.twig', $data + ['steps' => $this->content->steps(), 'ai' => $this->content->aiServices()]);
    }

    public function industry(Request $req, Response $res, array $args): Response
    {
        $match = null;
        foreach ($this->content->industries() as $i) {
            if ($i['slug'] === $args['slug']) {
                $match = $i;
            }
        }
        if (!$match) {
            throw new HttpNotFoundException($req);
        }
        $base = $this->baseUrl();
        $url = $base . '/industries/' . $match['slug'];
        $alt = self::PHOTO_ALT[$match['slug']] ?? $match['title'] . ' in the Philippines';
        $photo = '/assets/photos/' . $match['slug'] . '.jpg';
        $small = '/assets/photos/' . $match['slug'] . '-800.jpg';
        $srcset = is_file(__DIR__ . '/../../public' . $small) ? $small . ' 800w, ' . $photo . ' 1600w' : null;
        $data = $this->common([
            'title' => $match['title'] . ' applications in the Philippines | Nexova',
            'description' => self::clip($match['solution']),
            'canonical' => $url,
            'og_image' => $base . '/assets/photos/' . $match['slug'] . '.jpg', 'og_w' => 1600, 'og_h' => 900,
            'og_alt' => $alt,
            'preload_image' => $photo, 'preload_srcset' => $srcset,
            'jsonld' => [
                self::ld([
                    '@type' => 'Service', 'name' => $match['title'] . ' applications', 'serviceType' => $match['title'],
                    'description' => $match['solution'], 'url' => $url, 'areaServed' => ['@type' => 'Country', 'name' => 'Philippines'],
                    'image' => $base . '/assets/photos/' . $match['slug'] . '.jpg',
                    'provider' => ['@id' => $base . '/#org'],
                ]),
                self::ld([
                    '@type' => 'BreadcrumbList', 'itemListElement' => [
                        ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => $base . '/'],
                        ['@type' => 'ListItem', 'position' => 2, 'name' => 'Industries', 'item' => $base . '/#industries'],
                        ['@type' => 'ListItem', 'position' => 3, 'name' => $match['title'], 'item' => $url],
                    ],
                ]),
            ],
        ]);
        return $this->view->render($res, 'industry.twig', $data + [
            'i' => $match, 'photo_alt' => $alt, 'photo_srcset' => $srcset, 'twin' => self::TWIN[$match['slug']] ?? null, 'body_class' => 'page-industry',
        ]);
    }

    /** Static legal pages: privacy, cookies, terms. */
    public function legal(Request $req, Response $res, array $args): Response
    {
        $titles = ['privacy' => 'Privacy Policy', 'cookies' => 'Cookie Policy', 'terms' => 'Terms of Use'];
        $page = $args['page'];
        $data = $this->common([
            'title' => $titles[$page] . ' | Nexova',
            'description' => $titles[$page] . ' for the Nexova website.',
            'canonical' => $this->baseUrl() . '/' . $page,
        ]);
        return $this->view->render($res, 'legal.twig', $data + ['contact_href' => '/#contact', 'body_class' => 'page-plain', 'page' => $page, 'doc' => ['title' => $titles[$page]], 'updated' => '16 October 2026']);
    }

    public function sitemap(Request $req, Response $res): Response
    {
        $base = $this->baseUrl();
        $paths = ['/'];
        foreach ($this->content->industries() as $i) {
            $paths[] = '/industries/' . $i['slug'];
        }
        array_push($paths, '/privacy', '/cookies', '/terms');
        $xml = '<?xml version="1.0" encoding="UTF-8"?>' . "\n" . '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
        $mod = date('Y-m-d', max(filemtime(__DIR__ . '/../../templates/site.twig'), filemtime(__DIR__ . '/../../templates/industry.twig'), filemtime(__DIR__ . '/../../public/assets/site.css')));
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
