-- Faz 6: besin makroları (protein, karbonhidrat, yağ)
BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE recipes ADD protein_est NUMBER(6) DEFAULT 0';
  DBMS_OUTPUT.PUT_LINE('protein_est eklendi.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -1430 THEN DBMS_OUTPUT.PUT_LINE('protein_est zaten var.');
    ELSE RAISE;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE recipes ADD carbs_est NUMBER(6) DEFAULT 0';
  DBMS_OUTPUT.PUT_LINE('carbs_est eklendi.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -1430 THEN DBMS_OUTPUT.PUT_LINE('carbs_est zaten var.');
    ELSE RAISE;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE recipes ADD fat_est NUMBER(6) DEFAULT 0';
  DBMS_OUTPUT.PUT_LINE('fat_est eklendi.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -1430 THEN DBMS_OUTPUT.PUT_LINE('fat_est zaten var.');
    ELSE RAISE;
END;
/

BEGIN
  EXECUTE IMMEDIATE 'ALTER TABLE recipes ADD nutrition_source VARCHAR2(20) DEFAULT NULL';
  DBMS_OUTPUT.PUT_LINE('nutrition_source eklendi.');
EXCEPTION
  WHEN OTHERS THEN
    IF SQLCODE = -1430 THEN DBMS_OUTPUT.PUT_LINE('nutrition_source zaten var.');
    ELSE RAISE;
END;
/
