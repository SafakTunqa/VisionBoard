import os
from django.shortcuts import render
from django.conf import settings

def index(request):
    # 'static/imgrepository' klasörünün tam yolunu al
    image_repo_path = os.path.join(settings.BASE_DIR, 'static', 'imgrepository')
    
    image_files = []
    try:
        # Klasördeki tüm dosyaları listele
        all_files = os.listdir(image_repo_path)
        
        # Sadece geçerli resim dosyalarını al (gizli dosyaları vb. filtrele)
        image_files = [f for f in all_files 
                       if os.path.isfile(os.path.join(image_repo_path, f)) 
                       and f.lower().endswith(('.png', '.jpg', '.jpeg'))]
                       
    except FileNotFoundError:
        # Klasör bulunamazsa hata vermemesi için
        print("Uyarı: 'static/imgrepository' klasörü bulunamadı.")
    except Exception as e:
        print(f"Resimler okunurken bir hata oluştu: {e}")

    # Resim listesini ve temel yolu şablona (HTML) gönder
    context = {
        'image_list': image_files,
        'repository_path': f"{settings.STATIC_URL}imgrepository/"
    }
    
    return render(request, 'index.html', context)
