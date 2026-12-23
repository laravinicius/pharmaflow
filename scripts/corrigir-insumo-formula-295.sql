-- Execute o arquivo completo em uma sessão MariaDB dedicada à correção.
USE pharmaflow;
SET NAMES utf8mb4;

DELIMITER //
BEGIN NOT ATOMIC
  DECLARE formula_alvo INT DEFAULT 295;
  DECLARE nome_antigo VARCHAR(255) DEFAULT 'ACIDO HILAURONICO';
  DECLARE nome_corrigido VARCHAR(255) DEFAULT 'ÁCIDO HIALURÔNICO';
  DECLARE formula_encontrada INT;
  DECLARE item_alvo INT;
  DECLARE total_itens INT;
  DECLARE insumo_corrigido INT;
  DECLARE nome_cadastrado VARCHAR(255);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SET formula_encontrada = (SELECT id FROM formulas WHERE id = formula_alvo FOR UPDATE);
  IF formula_encontrada IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Fórmula 295 não encontrada.';
  END IF;

  SELECT COUNT(*), MIN(fi.id) INTO total_itens, item_alvo
  FROM formula_items fi
  JOIN insumos i ON i.id = fi.insumo_id
  WHERE fi.formula_id = formula_alvo AND BINARY i.name = BINARY nome_antigo
  FOR UPDATE;

  IF total_itens <> 1 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A fórmula 295 precisa ter exatamente um item ACIDO HILAURONICO.';
  END IF;

  SELECT MAX(id), MAX(name) INTO insumo_corrigido, nome_cadastrado
  FROM insumos WHERE name = nome_corrigido
  FOR UPDATE;

  IF insumo_corrigido IS NULL THEN
    INSERT INTO insumos (name) VALUES (nome_corrigido);
    SET insumo_corrigido = LAST_INSERT_ID();
  ELSEIF BINARY nome_cadastrado <> BINARY nome_corrigido THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Já existe um insumo com nome equivalente e grafia diferente no cadastro.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM formula_items
    WHERE formula_id = formula_alvo AND insumo_id = insumo_corrigido
    FOR UPDATE
  ) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A fórmula 295 já contém ÁCIDO HIALURÔNICO.';
  END IF;

  UPDATE formula_items SET insumo_id = insumo_corrigido WHERE id = item_alvo;
  COMMIT;

  SELECT fi.formula_id, i.name AS insumo, fi.quantity AS quantidade, fi.unit AS unidade
  FROM formula_items fi
  JOIN insumos i ON i.id = fi.insumo_id
  WHERE fi.id = item_alvo;
END//
DELIMITER ;
