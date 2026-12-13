# VisionBoard - Real-time Screen Scanner

<!-- Language Badges / Dil Seçimi -->
<div align="center">
  <a href="#en">🇺🇸 English</a> | <a href="#tr">🇹🇷 Türkçe</a>
</div>

<br>

<a id="en"></a>

## 🇺🇸 English Review

**VisionBoard** is a web-based computer vision application designed to perform real-time image matching and scanning directly in the browser. It leverages **Django** for the backend infrastructure and **OpenCV.js** for high-performance client-side image processing.

> **Note:** This project is part of my portfolio demonstrating the integration of Python web frameworks with advanced JavaScript libraries for real-time applications.

### 🚀 Features

*   **Real-time Video Processing:** Utilizes the user's camera/screen feed for live analysis.
*   **Computer Vision Integration:** Powered by **OpenCV.js** for efficient image matching algorithms running in the browser.
*   **Interactive Dashboard:**
    *   Live "Mini TV" preview of the video feed.
    *   Real-time status updates and metrics.
    *   Match logging system.
*   **Image Repository System:** Automatically scans and serves reference images from the server for matching.

### 🛠️ Tech Stack

*   **Backend:** Python, Django 5.x
*   **Frontend:** HTML5, CSS3 (Custom Design), JavaScript (ES6+)
*   **Computer Vision:** OpenCV.js (WebAssembly)
*   **Database:** SQLite (Default)

### 📦 Installation & Setup

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/yourusername/visionboard.git
    cd visionboard
    ```

2.  **Create a Virtual Environment:**
    ```bash
    python -m venv .venv
    # Windows:
    .\.venv\Scripts\activate
    # Mac/Linux:
    source .venv/bin/activate
    ```

3.  **Install Dependencies:**
    ```bash
    pip install -r requirements.txt
    ```

4.  **Run the Project:**
    You can use the included PowerShell helper script (Windows):
    ```powershell
    .\start.ps1
    ```
    Or standard Django commands:
    ```bash
    python manage.py runserver
    ```

5.  **Access the App:**
    Open your browser and navigate to `http://127.0.0.1:8000`.

---

<a id="tr"></a>

## 🇹🇷 Türkçe İnceleme

**VisionBoard**, doğrudan tarayıcı üzerinde çalışan, gerçek zamanlı görüntü eşleştirme ve tarama yeteneğine sahip web tabanlı bir "bilgisayarlı görü" (computer vision) uygulamasıdır. Backend altyapısı için **Django**, istemci tarafında (yüksek performanslı görüntü işleme) ise **OpenCV.js** teknolojilerinden yararlanır.

> **Not:** Bu proje, Python web çatıları ile gelişmiş JavaScript kütüphanelerinin gerçek zamanlı uygulamalarda nasıl entegre edilebileceğini gösteren kişisel portfolyomun bir parçasıdır.

### 🚀 Özellikler

*   **Gerçek Zamanlı Video İşleme:** Canlı analiz için kullanıcının kamerasını veya ekran akışını kullanır.
*   **Bilgisayarlı Görü Entegrasyonu:** Tarayıcıda çalışan verimli görüntü eşleştirme algoritmaları için **OpenCV.js** gücünü kullanır.
*   **İnteraktif Kontrol Paneli:**
    *   Video akışı için canlı "Mini TV" önizlemesi.
    *   Anlık durum güncellemeleri ve metrikler.
    *   Eşleşme (Match) kayıt sistemi.
*   **Görüntü Depo Sistemi:** Eşleştirme için kullanılacak referans resimleri sunucudan otomatik olarak tarar ve servis eder.

### 🛠️ Kullanılan Teknolojiler

*   **Backend (Arka Uç):** Python, Django 5.x
*   **Frontend (Ön Yüz):** HTML5, CSS3 (Özel Tasarım), JavaScript (ES6+)
*   **Computer Vision:** OpenCV.js (WebAssembly)
*   **Veritabanı:** SQLite (Varsayılan)

### 📦 Kurulum

1.  **Depoyu (Repository) Klonlayın:**
    ```bash
    git clone https://github.com/kullaniciadiniz/visionboard.git
    cd visionboard
    ```

2.  **Sanal Ortam (Virtual Environment) Oluşturun:**
    ```bash
    python -m venv .venv
    # Windows için:
    .\.venv\Scripts\activate
    # Mac/Linux için:
    source .venv/bin/activate
    ```

3.  **Gerekli Paketleri Yükleyin:**
    ```bash
    pip install -r requirements.txt
    ```

4.  **Projeyi Çalıştırın:**
    Dahil edilen PowerShell yardımcı betiğini kullanabilirsiniz (Windows):
    ```powershell
    .\start.ps1
    ```
    Veya standart Django komutlarını kullanabilirsiniz:
    ```bash
    python manage.py runserver
    ```

5.  **Uygulamaya Erişin:**
    Tarayıcınızı açın ve `http://127.0.0.1:8000` adresine gidin.

---
**Developer / Geliştirici** · [Şafak Kaçmaz](https://github.com/SafakTunqa)
