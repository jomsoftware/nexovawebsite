<?php
use App\Admin;
use App\Support\Db;
use DI\Container;
use Slim\Csrf\Guard;
use Slim\Factory\AppFactory;
use Slim\Views\Twig;
use Slim\Views\TwigMiddleware;

if (PHP_SAPI === 'cli-server' && is_file(__DIR__ . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH)) && !str_ends_with($_SERVER['REQUEST_URI'], '/')) {
    return false; // let the built-in server serve static assets
}

require __DIR__ . '/../vendor/autoload.php';
Dotenv\Dotenv::createImmutable(__DIR__ . '/..')->safeLoad();
$_ENV += getenv(); // real env vars (Railway) even when variables_order omits E

// Sessions live on the data volume so logins survive deploys.
$sessDir = Db::dataDir() . '/sessions';
is_dir($sessDir) || mkdir($sessDir, 0770, true);
session_save_path($sessDir);
session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
    'secure' => ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ($_SERVER['HTTPS'] ?? '')) === 'https' || ($_SERVER['HTTPS'] ?? '') === 'on',
]);
session_start();

$container = new Container();
$container->set(PDO::class, fn() => Db::connect());
$container->set(Twig::class, fn() => Twig::create(__DIR__ . '/../templates', ['cache' => false, 'autoescape' => 'html']));
AppFactory::setContainer($container);
$app = AppFactory::create();

$responseFactory = $app->getResponseFactory();
$guard = new Guard($responseFactory, 'csrf', persistentTokenMode: true);
$guard->setFailureHandler(function ($req, $handler) use ($responseFactory) {
    $res = $responseFactory->createResponse(400)->withHeader('Content-Type', 'application/json');
    $res->getBody()->write(json_encode(['ok' => false, 'message' => 'Session expired. Please refresh the page and try again.']));
    return $res;
});

$app->add(TwigMiddleware::createFromContainer($app, Twig::class));
// Expose CSRF token pair to templates (needs to run after the guard, so add guard last).
$app->add(function ($req, $handler) use ($container, $guard) {
    $container->get(Twig::class)->getEnvironment()->addGlobal('csrf', [
        'keys' => ['name' => $guard->getTokenNameKey(), 'value' => $guard->getTokenValueKey()],
        'name' => $req->getAttribute($guard->getTokenNameKey()),
        'value' => $req->getAttribute($guard->getTokenValueKey()),
    ]);
    return $handler->handle($req);
});
$app->add($guard);
// Opt-in (REDIRECT_TO_SITE_URL=1): send every other host, such as www, to SITE_URL with a 301.
if (($_ENV['REDIRECT_TO_SITE_URL'] ?? '') === '1' && !empty($_ENV['SITE_URL'])) {
    $app->add(function ($req, $handler) use ($responseFactory) {
        $want = parse_url($_ENV['SITE_URL'], PHP_URL_HOST);
        $host = strtolower($req->getHeaderLine('X-Forwarded-Host') ?: $req->getUri()->getHost());
        if ($want && $host !== $want && !in_array($host, ['localhost', '127.0.0.1'], true) && !str_ends_with($host, '.railway.app')) {
            $to = rtrim($_ENV['SITE_URL'], '/') . $req->getUri()->getPath() . ($req->getUri()->getQuery() ? '?' . $req->getUri()->getQuery() : '');
            return $responseFactory->createResponse(301)->withHeader('Location', $to);
        }
        return $handler->handle($req);
    });
}
// Keep platform hostnames (*.railway.app) out of search results; SITE_URL is the canonical host.
$app->add(function ($req, $handler) {
    $res = $handler->handle($req);
    $host = strtolower($req->getHeaderLine('X-Forwarded-Host') ?: $req->getUri()->getHost());
    return str_ends_with($host, '.railway.app') ? $res->withHeader('X-Robots-Tag', 'noindex') : $res;
});
$errors = $app->addErrorMiddleware(($_ENV['APP_ENV'] ?? 'production') === 'local', true, true);
$errors->setErrorHandler(Slim\Exception\HttpNotFoundException::class, function ($req) use ($container, $responseFactory) {
    return $container->get(App\Controllers\SiteController::class)->notFound($req, $responseFactory->createResponse(404));
});

$app->get('/', [App\Controllers\SiteController::class, 'home']);
$app->get('/industries/{slug:[a-z0-9-]+}', [App\Controllers\SiteController::class, 'industry']);
$app->get('/sitemap.xml', [App\Controllers\SiteController::class, 'sitemap']);
$app->get('/robots.txt', [App\Controllers\SiteController::class, 'robots']);
$app->get('/{page:privacy|cookies|terms|disclaimer}', [App\Controllers\SiteController::class, 'legal']);
$app->get('/uploads/{file}', [App\Controllers\SiteController::class, 'upload']);
$app->post('/contact', [App\Controllers\ContactController::class, 'submit']);

$app->get('/admin/login', [Admin\AuthController::class, 'form']);
$app->post('/admin/login', [Admin\AuthController::class, 'login']);

$app->group('/admin', function ($g) {
    $g->get('', [Admin\DashboardController::class, 'index']);
    $g->post('/logout', [Admin\AuthController::class, 'logout']);

    $g->get('/products', [Admin\ProductController::class, 'index']);
    $g->get('/products/new', [Admin\ProductController::class, 'form']);
    $g->post('/products', [Admin\ProductController::class, 'save']);
    $g->get('/products/{id:[0-9]+}', [Admin\ProductController::class, 'form']);
    $g->post('/products/{id:[0-9]+}', [Admin\ProductController::class, 'save']);
    $g->post('/products/{id:[0-9]+}/delete', [Admin\ProductController::class, 'delete']);
    $g->post('/products/{id:[0-9]+}/move/{dir:up|down}', [Admin\ProductController::class, 'move']);

    $k = '{kind:industries|ai|services|steps}';
    $g->get("/$k", [Admin\ListController::class, 'index']);
    $g->get("/$k/new", [Admin\ListController::class, 'form']);
    $g->post("/$k", [Admin\ListController::class, 'save']);
    $g->get("/$k/{id:[0-9]+}", [Admin\ListController::class, 'form']);
    $g->post("/$k/{id:[0-9]+}", [Admin\ListController::class, 'save']);
    $g->post("/$k/{id:[0-9]+}/delete", [Admin\ListController::class, 'delete']);
    $g->post("/$k/{id:[0-9]+}/move/{dir:up|down}", [Admin\ListController::class, 'move']);

    $g->get('/settings', [Admin\SettingsController::class, 'form']);
    $g->post('/settings', [Admin\SettingsController::class, 'save']);

    $g->get('/messages', [Admin\MessageController::class, 'index']);
    $g->post('/messages/{id:[0-9]+}/toggle', [Admin\MessageController::class, 'toggle']);
    $g->post('/messages/{id:[0-9]+}/delete', [Admin\MessageController::class, 'delete']);
})->add(function ($req, $handler) use ($container) {
    $n = $container->get(PDO::class)->query('SELECT COUNT(*) FROM messages WHERE read = 0')->fetchColumn();
    $container->get(Twig::class)->getEnvironment()->addGlobal('unread_count', (int) $n);
    return $handler->handle($req);
})->add(new Admin\AuthMiddleware());

$app->run();
