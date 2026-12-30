/* Market Square - fixed lists: categories and Cameroon locations (regions > divisions > towns).
   The admin can add categories and towns later; these are the starting lists. */
(function () {
  // ---- categories:  id | English | Français | icon | sub-categories "id:English:Français;..."
  const RAW = [
    ['phones', 'Phones & Tablets', 'Téléphones & tablettes', 'fa-mobile-screen', 'smartphones:Smartphones:Smartphones;tablets:Tablets:Tablettes;phone-acc:Phone accessories:Accessoires téléphone;chargers:Chargers & power banks:Chargeurs & batteries externes'],
    ['computers', 'Computers & Office', 'Ordinateurs & bureau', 'fa-laptop', 'laptops:Laptops:Ordinateurs portables;desktops:Desktop computers:Ordinateurs fixes;printers:Printers & scanners:Imprimantes & scanners;pc-acc:Computer accessories:Accessoires informatiques;office-eq:Office equipment:Matériel de bureau'],
    ['electronics', 'Electronics & Audio', 'Électronique & audio', 'fa-headphones', 'tv:TV & video:TV & vidéo;audio:Audio & headphones:Audio & casques;cameras:Cameras:Appareils photo;gaming:Games & consoles:Jeux & consoles;solar:Solar & power:Solaire & énergie'],
    ['appliances', 'Home Appliances', 'Électroménager', 'fa-blender', 'fridges:Fridges & freezers:Réfrigérateurs & congélateurs;washers:Washing machines:Machines à laver;cookers:Cookers & ovens:Cuisinières & fours;cooling:Fans & air conditioners:Ventilateurs & climatiseurs;small-app:Small appliances:Petit électroménager'],
    ['furniture', 'Furniture & Decor', 'Meubles & décoration', 'fa-couch', 'seating:Chairs & sofas:Chaises & canapés;beds:Beds & mattresses:Lits & matelas;tables:Tables & desks:Tables & bureaux;storage:Wardrobes & storage:Armoires & rangements;decor:Decor & lighting:Décoration & éclairage'],
    ['fashion', 'Fashion & Clothing', 'Mode & vêtements', 'fa-shirt', 'men:Men:Hommes;women:Women:Femmes;kids-wear:Children:Enfants;traditional:Traditional wear:Tenues traditionnelles;fabrics:Fabrics & tailoring:Tissus & couture'],
    ['shoes-bags', 'Shoes, Bags & Accessories', 'Chaussures, sacs & accessoires', 'fa-bag-shopping', 'shoes:Shoes:Chaussures;bags:Bags:Sacs;watches:Watches & jewellery:Montres & bijoux'],
    ['beauty', 'Beauty & Personal Care', 'Beauté & soins', 'fa-spa', 'skincare:Skincare:Soins de la peau;hair:Hair & wigs:Cheveux & perruques;perfume:Perfumes:Parfums;makeup:Makeup:Maquillage'],
    ['vehicles', 'Vehicles', 'Véhicules', 'fa-car', 'cars:Cars:Voitures;motorbikes:Motorbikes:Motos;trucks:Trucks & buses:Camions & bus;bicycles:Bicycles:Vélos;parts:Spare parts & accessories:Pièces & accessoires'],
    ['property', 'Property', 'Immobilier', 'fa-house', 'for-sale:Houses for sale:Maisons à vendre;for-rent:For rent:À louer;land:Land & plots:Terrains;commercial:Shops & offices:Boutiques & bureaux'],
    ['food', 'Food & Agriculture', 'Alimentation & agriculture', 'fa-wheat-awn', 'produce:Fresh produce:Produits frais;grains:Grains & tubers:Céréales & tubercules;packaged:Packaged food & drinks:Aliments & boissons;farm-eq:Farm tools & inputs:Outils & intrants agricoles;livestock:Livestock & poultry:Élevage & volaille'],
    ['construction', 'Building & Hardware', 'Construction & quincaillerie', 'fa-screwdriver-wrench', 'materials:Building materials:Matériaux;tools:Tools:Outils;plumbing:Plumbing & electrical:Plomberie & électricité;machinery:Machinery:Machines'],
    ['sports', 'Sports & Fitness', 'Sport & fitness', 'fa-dumbbell', 'gym:Gym equipment:Équipement de gym;sportswear:Sportswear:Vêtements de sport;outdoor:Outdoor & camping:Plein air & camping'],
    ['baby', 'Baby & Kids', 'Bébé & enfants', 'fa-baby-carriage', 'baby-gear:Baby gear:Articles pour bébé;toys:Toys:Jouets;school:School supplies:Fournitures scolaires'],
    ['books', 'Books & Stationery', 'Livres & papeterie', 'fa-book', 'books-sub:Books:Livres;stationery:Stationery:Papeterie'],
    ['arts', 'Music, Art & Crafts', 'Musique, art & artisanat', 'fa-guitar', 'instruments:Musical instruments:Instruments de musique;art:Art & crafts:Art & artisanat'],
    ['services', 'Services', 'Services', 'fa-handshake', 'repairs:Repairs:Réparations;hair-beauty:Hair & beauty services:Coiffure & beauté;events:Events & catering:Événements & traiteur;transport:Transport & delivery:Transport & livraison;cleaning:Cleaning & home:Nettoyage & maison;training:Tutoring & training:Cours & formation;other-serv:Other services:Autres services'],
    ['animals', 'Animals & Pets', 'Animaux', 'fa-paw', 'dogs:Dogs:Chiens;cats:Cats:Chats;poultry:Birds & poultry:Oiseaux & volaille;livestock:Livestock:Bétail;pet-supplies:Pet supplies:Accessoires animaux'],
    ['other', 'Other', 'Autres', 'fa-box-open', '']
  ];
  window.MS_CATS = RAW.map((r) => ({
    id: r[0], en: r[1], fr: r[2], icon: r[3],
    subs: r[4] ? r[4].split(';').map((s) => { const p = s.split(':'); return { id: p[0], en: p[1], fr: p[2] }; }) : []
  }));

  // ---- Cameroon: 10 regions, 58 divisions, main towns. "Other town" can always be typed in.
  const L = [
    ['adamawa', 'Adamawa', 'Adamaoua', 'Vina:Ngaoundéré,Belel,Nyambaka,Martap|Djérem:Tibati,Ngaoundal|Faro-et-Déo:Tignère,Kontcha|Mayo-Banyo:Banyo,Bankim|Mbéré:Meiganga,Djohong,Ngaoui,Dir'],
    ['centre', 'Centre', 'Centre', 'Mfoundi:Yaoundé|Mbam-et-Inoubou:Bafia,Ndikiniméki,Bokito,Makénéné|Mbam-et-Kim:Ntui,Yoko,Ngoro|Haute-Sanaga:Nanga-Eboko,Minta,Bibey|Lekié:Monatélé,Obala,Sa\'a,Evodoula,Okola|Méfou-et-Afamba:Mfou,Soa,Esse,Awae,Edzendouan|Méfou-et-Akono:Ngoumou,Akono,Mbankomo,Bikok|Nyong-et-Kéllé:Éséka,Makak,Matomb|Nyong-et-Mfoumou:Akonolinga,Ayos,Endom|Nyong-et-So\'o:Mbalmayo,Nkolmetet,Ngomedzap'],
    ['east', 'East', 'Est', 'Lom-et-Djérem:Bertoua,Bétaré-Oya,Garoua-Boulaï|Kadey:Batouri,Kette,Ndelele,Mbang|Haut-Nyong:Abong-Mbang,Lomié,Doumé,Messamena,Dimako|Boumba-et-Ngoko:Yokadouma,Moloundou,Salapoumbé'],
    ['far-north', 'Far North', 'Extrême-Nord', 'Diamaré:Maroua,Meskine,Bogo|Logone-et-Chari:Kousséri,Makary,Blangoua|Mayo-Danay:Yagoua,Maga,Kai-Kai,Guéré|Mayo-Kani:Kaélé,Guidiguis,Moulvoudaye|Mayo-Sava:Mora,Tokombéré,Kolofata|Mayo-Tsanaga:Mokolo,Bourrha,Koza'],
    ['littoral', 'Littoral', 'Littoral', 'Wouri:Douala|Moungo:Nkongsamba,Mbanga,Loum,Manjo,Penja,Melong,Dibombari|Nkam:Yabassi,Yingui,Nkondjock|Sanaga-Maritime:Édéa,Dizangué,Pouma,Ngambé'],
    ['north', 'North', 'Nord', 'Bénoué:Garoua,Pitoa,Lagdo,Bibemi|Mayo-Louti:Guider,Figuil|Mayo-Rey:Tcholliré,Rey-Bouba,Touboro|Faro:Poli,Beka'],
    ['north-west', 'North-West', 'Nord-Ouest', 'Mezam:Bamenda,Bafut,Tubah,Santa|Bui:Kumbo,Jakiri,Oku|Boyo:Fonfuka,Belo|Donga-Mantung:Nkambé,Ndu,Misaje|Menchum:Wum,Furu-Awa,Benakuma|Momo:Mbengwi,Batibo|Ngo-Ketunjia:Ndop,Babessi,Balikumbat'],
    ['west', 'West', 'Ouest', 'Mifi:Bafoussam|Bamboutos:Mbouda,Babadjou|Haut-Nkam:Bafang,Kékem,Bana|Hauts-Plateaux:Baham,Bamendjou|Koung-Khi:Bandjoun,Poumougne|Ménoua:Dschang,Santchou,Penka-Michel|Ndé:Bangangté,Tonga,Bazou|Noun:Foumban,Foumbot,Koutaba,Kouoptamo'],
    ['south', 'South', 'Sud', 'Mvila:Ebolowa,Mengong,Biwong-Bulu|Dja-et-Lobo:Sangmélima,Djoum,Meyomessi,Bengbis|Océan:Kribi,Campo,Lolodorf,Akom II|Vallée-du-Ntem:Ambam,Ma\'an,Olamze'],
    ['south-west', 'South-West', 'Sud-Ouest', 'Fako:Buea,Limbe,Tiko,Muyuka,Idenau|Meme:Kumba,Konye,Mbonge|Manyu:Mamfe,Akwaya,Eyumojock|Ndian:Mundemba,Bamusso,Idabato|Lebialem:Menji,Alou,Wabane|Koupé-Manengouba:Bangem,Tombel,Nguti']
  ];
  window.MS_REGIONS = L.map((r) => ({
    id: r[0], en: r[1], fr: r[2],
    divs: r[3].split('|').map((d) => { const p = d.split(':'); return { name: p[0], towns: p[1].split(',') }; })
  }));
})();
