# PowerShell Django Yönetim Betiği
# Bu betik, temel Django komutlarını kolayca çalıştırmak için bir menü sunar.

# Sanal ortamdaki Python ve Pip yollarını tanımla
$python = ".\.venv\Scripts\python.exe"
$pip = ".\.venv\Scripts\pip.exe"

# Gerekli dosyaların varlığını kontrol et
if (-not (Test-Path $python)) {
    Write-Host "HATA: Sanal ortam bulunamadı! '.\.venv\Scripts\python.exe' dosyası mevcut değil." -ForegroundColor Red
    Write-Host "Lütfen 'python -m venv .venv' komutuyla sanal ortamı oluşturduğunuzdan emin olun." -ForegroundColor Yellow
    Pause
    exit
}

if (-not (Test-Path "manage.py")) {
    Write-Host "HATA: 'manage.py' dosyası bu dizinde bulunamadı." -ForegroundColor Red
    Write-Host "Lütfen betiği projenin ana dizininden çalıştırdığınızdan emin olun." -ForegroundColor Yellow
    Pause
    exit
}


# Kullanıcıya seçenekleri sunan döngü
while ($true) {
    Clear-Host
    Write-Host "----------- MONSTERCARD DJANGO YÖNETİM PANELİ -----------" -ForegroundColor Green
    Write-Host ""
    Write-Host "1. Geliştirme Sunucusunu Başlat (runserver)"
    Write-Host "2. Veritabanı Değişikliklerini Uygula (migrate)"
    Write-Host "3. Model Değişikliklerini Algıla (makemigrations)"
    Write-Host "4. Proje Bağımlılıklarını Kur (pip install -r requirements.txt)"
    Write-Host "5. Proje Bağımlılıklarını Dondur (pip freeze > requirements.txt)"
    Write-Host "6. Django Shell'i Başlat"
    Write-Host "7. Yeni Uygulama Oluştur (startapp)"
    Write-Host "q. Çıkış"
    Write-Host ""
    
    $secim = Read-Host "Lütfen bir işlem seçin [1-7, q]"

    switch ($secim) {
        "1" {
            Write-Host "Geliştirme sunucusu başlatılıyor... (Durdurmak için CTRL+C)" -ForegroundColor Cyan
            & $python manage.py runserver
            Pause # Sunucu durduktan sonra mesajların kaybolmaması için
        }
        "2" {
            Write-Host "Veritabanı migration'ları uygulanıyor..." -ForegroundColor Cyan
            & $python manage.py migrate
            Pause
        }
        "3" {
            Write-Host "Model değişiklikleri için migration dosyaları oluşturuluyor..." -ForegroundColor Cyan
            & $python manage.py makemigrations
            Pause
        }
        "4" {
            if (Test-Path "requirements.txt") {
                Write-Host "'requirements.txt' dosyasından bağımlılıklar yükleniyor..." -ForegroundColor Cyan
                & $pip install -r requirements.txt
            }
            else {
                Write-Host "HATA: 'requirements.txt' dosyası bulunamadı." -ForegroundColor Red
            }
            Pause
        }
        "5" {
            Write-Host "Mevcut bağımlılıklar 'requirements.txt' dosyasına yazılıyor..." -ForegroundColor Cyan
            & $pip freeze > requirements.txt
            Write-Host "'requirements.txt' dosyası oluşturuldu/güncellendi." -ForegroundColor Green
            Pause
        }
        "6" {
            Write-Host "Django Shell başlatılıyor..." -ForegroundColor Cyan
            & $python manage.py shell
            Pause
        }
        "7" {
            $appName = Read-Host "Oluşturulacak uygulamanın adını girin"
            if ($appName) {
                Write-Host "'$appName' adında yeni bir uygulama oluşturuluyor..." -ForegroundColor Cyan
                & $python manage.py startapp $appName
                Write-Host "'$appName' uygulaması başarıyla oluşturuldu." -ForegroundColor Green
            }
            else {
                Write-Host "Uygulama adı girilmedi, işlem iptal edildi." -ForegroundColor Yellow
            }
            Pause
        }
        "q" {
            Write-Host "Çıkılıyor..."
            return # Döngüden ve betikten çık
        }
        default {
            Write-Host "Geçersiz seçim, lütfen tekrar deneyin." -ForegroundColor Yellow
            Pause
        }
    }
}