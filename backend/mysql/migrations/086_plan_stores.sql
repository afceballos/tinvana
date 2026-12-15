UPDATE plans SET limits=JSON_SET(limits,'$.stores',CASE name WHEN 'Escala' THEN 3 WHEN 'Pro' THEN 8 ELSE 1 END) WHERE name IN ('Arranque','Emprende','Escala','Pro')
